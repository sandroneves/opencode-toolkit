const english = {
  "menu.moreSessionActions": "More session actions",
  "menu.moveSession": "Move session to another project",
  "menu.loadingProjects": "Loading projects…",
  "menu.noProjects": "No other projects found.",
  "menu.projectsFailed": "Could not load projects. Try opening the menu again.",
  "dialog.searchProjects": "Search projects…",
  "status.moving": "Moving session…",
  "status.moved": "Session moved to the selected project.",
  "status.failed": "Could not move the session. Check the folder and try again.",
} as const

type MessageKey = keyof typeof english
type Messages = Readonly<Record<MessageKey, string>>

const portuguese = {
  "menu.moreSessionActions": "Mais opções da sessão",
  "menu.moveSession": "Mover sessão para outro projeto",
  "menu.loadingProjects": "Carregando projetos…",
  "menu.noProjects": "Nenhum outro projeto encontrado.",
  "menu.projectsFailed": "Não foi possível carregar os projetos. Tente abrir o menu novamente.",
  "dialog.searchProjects": "Buscar projetos…",
  "status.moving": "Movendo sessão…",
  "status.moved": "Sessão movida para o projeto selecionado.",
  "status.failed": "Não foi possível mover a sessão. Confira a pasta e tente novamente.",
} satisfies Messages

const portuguesePortugal = {
  "menu.moreSessionActions": "Mais opções da sessão",
  "menu.moveSession": "Mover sessão para outro projeto",
  "menu.loadingProjects": "A carregar projetos…",
  "menu.noProjects": "Não foram encontrados outros projetos.",
  "menu.projectsFailed": "Não foi possível carregar os projetos. Volte a abrir o menu.",
  "dialog.searchProjects": "Pesquisar projetos…",
  "status.moving": "A mover a sessão…",
  "status.moved": "Sessão movida para o projeto selecionado.",
  "status.failed": "Não foi possível mover a sessão. Verifique o projeto e tente novamente.",
} satisfies Messages

const spanish = {
  "menu.moreSessionActions": "Más acciones de la sesión",
  "menu.moveSession": "Mover la sesión a otro proyecto",
  "menu.loadingProjects": "Cargando proyectos…",
  "menu.noProjects": "No se encontraron otros proyectos.",
  "menu.projectsFailed": "No se pudieron cargar los proyectos. Intenta abrir el menú de nuevo.",
  "dialog.searchProjects": "Buscar proyectos…",
  "status.moving": "Moviendo la sesión…",
  "status.moved": "Sesión movida al proyecto seleccionado.",
  "status.failed": "No se pudo mover la sesión. Comprueba la carpeta e inténtalo de nuevo.",
} satisfies Messages

const italian = {
  "menu.moreSessionActions": "Altre azioni della sessione",
  "menu.moveSession": "Sposta la sessione in un altro progetto",
  "menu.loadingProjects": "Caricamento dei progetti…",
  "menu.noProjects": "Nessun altro progetto trovato.",
  "menu.projectsFailed": "Impossibile caricare i progetti. Riapri il menu.",
  "dialog.searchProjects": "Cerca progetti…",
  "status.moving": "Spostamento della sessione…",
  "status.moved": "Sessione spostata nel progetto selezionato.",
  "status.failed": "Impossibile spostare la sessione. Controlla il progetto e riprova.",
} satisfies Messages

const french = {
  "menu.moreSessionActions": "Autres actions de la session",
  "menu.moveSession": "Déplacer la session vers un autre projet",
  "menu.loadingProjects": "Chargement des projets…",
  "menu.noProjects": "Aucun autre projet trouvé.",
  "menu.projectsFailed": "Impossible de charger les projets. Rouvrez le menu.",
  "dialog.searchProjects": "Rechercher des projets…",
  "status.moving": "Déplacement de la session…",
  "status.moved": "Session déplacée vers le projet sélectionné.",
  "status.failed": "Impossible de déplacer la session. Vérifiez le projet et réessayez.",
} satisfies Messages

const german = {
  "menu.moreSessionActions": "Weitere Sitzungsaktionen",
  "menu.moveSession": "Sitzung in ein anderes Projekt verschieben",
  "menu.loadingProjects": "Projekte werden geladen…",
  "menu.noProjects": "Keine weiteren Projekte gefunden.",
  "menu.projectsFailed": "Projekte konnten nicht geladen werden. Öffne das Menü erneut.",
  "dialog.searchProjects": "Projekte suchen…",
  "status.moving": "Sitzung wird verschoben…",
  "status.moved": "Sitzung wurde in das ausgewählte Projekt verschoben.",
  "status.failed": "Sitzung konnte nicht verschoben werden. Überprüfe das Projekt und versuche es erneut.",
} satisfies Messages

const chineseSimplified = {
  "menu.moreSessionActions": "更多会话操作",
  "menu.moveSession": "将会话移动到另一个项目",
  "menu.loadingProjects": "正在加载项目…",
  "menu.noProjects": "未找到其他项目。",
  "menu.projectsFailed": "无法加载项目。请重新打开菜单。",
  "dialog.searchProjects": "搜索项目…",
  "status.moving": "正在移动会话…",
  "status.moved": "会话已移动到所选项目。",
  "status.failed": "无法移动会话。请检查项目后重试。",
} satisfies Messages

const chineseTraditional = {
  "menu.moreSessionActions": "更多工作階段操作",
  "menu.moveSession": "將工作階段移至另一個專案",
  "menu.loadingProjects": "正在載入專案…",
  "menu.noProjects": "找不到其他專案。",
  "menu.projectsFailed": "無法載入專案。請重新開啟選單。",
  "dialog.searchProjects": "搜尋專案…",
  "status.moving": "正在移動工作階段…",
  "status.moved": "工作階段已移至所選專案。",
  "status.failed": "無法移動工作階段。請檢查專案後再試一次。",
} satisfies Messages

export const catalogs = {
  en: english,
  pt: portuguese,
  "pt-BR": portuguese,
  "pt-PT": portuguesePortugal,
  es: spanish,
  "es-ES": spanish,
  "es-MX": spanish,
  it: italian,
  "it-IT": italian,
  fr: french,
  "fr-FR": french,
  de: german,
  "de-DE": german,
  zh: chineseSimplified,
  "zh-CN": chineseSimplified,
  "zh-Hans": chineseSimplified,
  "zh-TW": chineseTraditional,
  "zh-Hant": chineseTraditional,
} satisfies Readonly<Record<string, Messages>>

const catalogsByNormalizedLocale = Object.fromEntries(
  Object.entries(catalogs).map(([locale, messages]) => [locale.toLowerCase(), messages]),
) as Record<string, Messages>

export function translate(locale: string, key: MessageKey): string {
  const normalizedLocale = locale.trim().replaceAll("_", "-").toLowerCase()
  const exact = catalogsByNormalizedLocale[normalizedLocale]
  if (exact) return exact[key]

  if (
    normalizedLocale.startsWith("zh-hant") ||
    normalizedLocale.startsWith("zh-tw") ||
    normalizedLocale.startsWith("zh-hk") ||
    normalizedLocale.startsWith("zh-mo")
  ) {
    return chineseTraditional[key]
  }

  const language = normalizedLocale.split("-")[0]
  return catalogsByNormalizedLocale[language]?.[key] ?? english[key]
}
