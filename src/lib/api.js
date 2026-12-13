// DHIS2 Web API access through the app-runtime data engine.
//
// Translations: every metadata request carries `locale`, so the server
// returns display* fields (displayName, displayFormName, displayDescription)
// in that language, falling back to the default text where a translation is
// missing. Untranslated names are fetched too, because the grid layout is
// worked out from the original form names.

const NAMESPACE = 'd2-autogen-forms'

const chunk = (arr, n) => {
    const out = []
    for (let i = 0; i < arr.length; i += n) {
        out.push(arr.slice(i, i + n))
    }
    return out
}

const withLocale = (params, locale) => (locale ? { ...params, locale } : params)

const fetchByIds = async (engine, resource, ids, fields, locale) => {
    const results = []
    for (const part of chunk([...new Set(ids)].filter(Boolean), 100)) {
        const { r } = await engine.query({
            r: {
                resource,
                params: withLocale({ filter: `id:in:[${part.join(',')}]`, fields, paging: false }, locale),
            },
        })
        results.push(...r[resource])
    }
    return results
}

const langOf = (locale) => String(locale || '').split(/[_-]/)[0].toLowerCase()

/**
 * A language's name in that language ("Français", "Русский"), so everyone
 * can find their language whatever their own DHIS2 interface language is.
 */
export const nativeName = (locale) => {
    try {
        const tag = String(locale).replace('_', '-')
        const name = new Intl.DisplayNames([tag], { type: 'language' }).of(tag)
        return name && name !== tag ? name.charAt(0).toLocaleUpperCase(tag) + name.slice(1) : null
    } catch {
        return null
    }
}

/**
 * Pick the language to start with from the user's DHIS2 settings: the
 * database (content) locale if set, else the interface locale. Matches
 * exactly first, then by language (fr_FR <-> fr). Falls back to English.
 */
export const pickUserLanguage = (languages, settings) => {
    const candidates = [settings?.keyDbLocale, settings?.keyUiLocale].filter(Boolean)
    for (const c of candidates) {
        const exact = languages.find((l) => l.locale === c)
        if (exact) {
            return { locale: exact.locale, userLocale: c }
        }
        const sameLang = languages.find((l) => langOf(l.locale) === langOf(c))
        if (sameLang) {
            return { locale: sameLang.locale, userLocale: c }
        }
    }
    return { locale: 'en', userLocale: candidates[0] || 'en' }
}

/**
 * Languages the GNARF form is actually translated into (database locales
 * that appear in its section translations), plus English, and the one
 * matching the user's DHIS2 language, used as the default.
 */
export const fetchLanguages = async (engine) => {
    const { db, settings, used } = await engine.query({
        db: { resource: 'locales/db', params: { fields: 'locale,name,displayName' } },
        settings: { resource: 'userSettings' },
        used: {
            resource: 'dataSets',
            params: { filter: 'code:like:GNARF', fields: 'sections[translations[locale]]', paging: false },
        },
    })
    const translated = new Set()
    for (const ds of used?.dataSets || []) {
        for (const s of ds.sections || []) {
            for (const t of s.translations || []) {
                translated.add(t.locale)
            }
        }
    }
    const list = (Array.isArray(db) ? db : db?.locales || [])
        .filter((l) => langOf(l.locale) === 'en' || translated.has(l.locale))
        .map((l) => ({
            locale: l.locale,
            name: nativeName(l.locale) || l.displayName || l.name || l.locale,
        }))
    if (!list.some((l) => langOf(l.locale) === 'en')) {
        list.unshift({ locale: 'en', name: 'English' })
    }
    list.sort((a, b) => (a.locale === 'en' ? -1 : b.locale === 'en' ? 1 : a.name.localeCompare(b.name)))
    const { locale, userLocale } = pickUserLanguage(list, settings)
    return { languages: list, defaultLocale: locale, userLocale }
}

/** Data sets that have a d2-autogen-forms configuration (GNARF and its approval copy). */
export const fetchDataSets = async (engine, locale) => {
    const { keys, ds } = await engine.query({
        keys: { resource: `dataStore/${NAMESPACE}` },
        ds: {
            resource: 'dataSets',
            params: withLocale(
                { fields: 'id,code,displayName,periodType', filter: 'code:like:GNARF', paging: false },
                locale
            ),
        },
    })
    const configured = new Set(keys)
    return ds.dataSets
        .filter((d) => configured.has(d.code))
        .sort((a, b) => a.displayName.localeCompare(b.displayName))
}

/** Everything needed to lay out the form, fetched once per data set and language. */
export const fetchMetadata = async (engine, dataSetId, dataSetCode, locale) => {
    const { dataSet, config } = await engine.query({
        dataSet: {
            resource: `dataSets/${dataSetId}`,
            params: withLocale(
                {
                    fields: [
                        'id,code,displayName,periodType',
                        'organisationUnits[id,displayName,level]',
                        'sections[id,code,name,displayName,sortOrder,dataElements[id],greyedFields[dataElement[id],categoryOptionCombo[id]]]',
                        'dataSetElements[categoryCombo[id],dataElement[id,code,name,displayName,formName,displayFormName,valueType,optionSet[id],categoryCombo[id]]]',
                    ].join(','),
                },
                locale
            ),
        },
        config: { resource: `dataStore/${NAMESPACE}/${dataSetCode}` },
    })

    const dataElements = dataSet.dataSetElements.map(({ dataElement, categoryCombo }) => ({
        ...dataElement,
        // a data set element can override the data element's category combo
        categoryCombo: categoryCombo || dataElement.categoryCombo,
    }))

    const sectionsConfig = config?.dataSets?.[dataSetCode] || {}
    const constantCodes = new Set()
    for (const s of Object.values(sectionsConfig.sections || {})) {
        for (const t of Object.values(s.texts || {})) {
            t?.code && constantCodes.add(t.code)
        }
    }
    for (const d of Object.values(config?.dataElements || {})) {
        d?.texts?.name?.code && constantCodes.add(d.texts.name.code)
    }

    const [categoryCombos, optionSets, constants] = await Promise.all([
        fetchByIds(
            engine,
            'categoryCombos',
            dataElements.map((d) => d.categoryCombo?.id),
            'id,name,isDefault,categories[id,code,name,displayName,categoryOptions[id,code,name,displayName,displayFormName]],categoryOptionCombos[id,name,displayName,categoryOptions[id]]',
            locale
        ),
        fetchByIds(
            engine,
            'optionSets',
            dataElements.map((d) => d.optionSet?.id),
            'id,options[code,displayName~rename(name)]',
            locale
        ),
        constantCodes.size
            ? engine
                  .query({
                      c: {
                          resource: 'constants',
                          params: withLocale(
                              {
                                  filter: `code:in:[${[...constantCodes].join(',')}]`,
                                  fields: 'code,description,displayDescription',
                                  paging: false,
                              },
                              locale
                          ),
                      },
                  })
                  .then(({ c }) =>
                      c.constants.map((k) => ({ code: k.code, description: k.displayDescription || k.description }))
                  )
            : [],
    ])

    return {
        locale: locale || 'en',
        dataSet: {
            ...dataSet,
            organisationUnits: [...dataSet.organisationUnits].sort((a, b) =>
                a.displayName.localeCompare(b.displayName)
            ),
        },
        dataElements,
        categoryCombos,
        optionSets,
        constants,
        config: {
            sections: sectionsConfig.sections || {},
            dataElements: config?.dataElements || {},
        },
    }
}

/** Values for one org unit + period, keyed "dataElementId.categoryOptionComboId". */
export const fetchValues = async (engine, dataSetId, orgUnit, period) => {
    const { v } = await engine.query({
        v: {
            resource: 'dataValueSets',
            params: { dataSet: dataSetId, orgUnit, period },
        },
    })
    const map = new Map()
    for (const dv of v.dataValues || []) {
        map.set(`${dv.dataElement}.${dv.categoryOptionCombo}`, dv.value)
    }
    return map
}
