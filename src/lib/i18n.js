// Fixed wording that the app itself prints in the PDF (form content comes
// translated from DHIS2). Languages not listed fall back to English.

const STRINGS = {
    fr: {
        'Organisation unit': "Unité d'organisation",
        Period: 'Période',
        Content: 'Contenu',
        'Tabs included': 'Onglets inclus',
        Generated: 'Généré le',
        by: 'par',
        'With data': 'Avec données',
        'Blank form (without data)': 'Formulaire vierge (sans données)',
        'Answer options': 'Options de réponse',
        Question: 'Question',
        Options: 'Options',
        Value: 'Valeur',
        Yes: 'Oui',
        No: 'Non',
        Page: 'Page',
        of: 'sur',
        'Other sections': 'Autres sections',
        '(tab not open for this organisation unit)': "(onglet non ouvert pour cette unité d'organisation)",
        'Developed by': 'Développé par',
    },
    es: {
        'Organisation unit': 'Unidad organizativa',
        Period: 'Periodo',
        Content: 'Contenido',
        'Tabs included': 'Pestañas incluidas',
        Generated: 'Generado',
        by: 'por',
        'With data': 'Con datos',
        'Blank form (without data)': 'Formulario en blanco (sin datos)',
        'Answer options': 'Opciones de respuesta',
        Question: 'Pregunta',
        Options: 'Opciones',
        Value: 'Valor',
        Yes: 'Sí',
        No: 'No',
        Page: 'Página',
        of: 'de',
        'Other sections': 'Otras secciones',
        '(tab not open for this organisation unit)': '(pestaña no abierta para esta unidad organizativa)',
        'Developed by': 'Desarrollado por',
    },
    pt: {
        'Organisation unit': 'Unidade organizacional',
        Period: 'Período',
        Content: 'Conteúdo',
        'Tabs included': 'Separadores incluídos',
        Generated: 'Gerado',
        by: 'por',
        'With data': 'Com dados',
        'Blank form (without data)': 'Formulário em branco (sem dados)',
        'Answer options': 'Opções de resposta',
        Question: 'Pergunta',
        Options: 'Opções',
        Value: 'Valor',
        Yes: 'Sim',
        No: 'Não',
        Page: 'Página',
        of: 'de',
        'Other sections': 'Outras secções',
        '(tab not open for this organisation unit)': '(separador não aberto para esta unidade organizacional)',
        'Developed by': 'Desenvolvido por',
    },
}

/** Returns t(key) for a DHIS2 locale such as 'fr', 'fr_FR' or 'pt_BR'. */
export const makeT = (locale = 'en') => {
    const lang = String(locale).split(/[_-]/)[0]
    const table = STRINGS[locale] || STRINGS[lang] || {}
    return (key) => table[key] ?? key
}
