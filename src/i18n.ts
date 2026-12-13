const english = {
  "menu.sessionActions": "Actions",
  "menu.moveSession": "Move session to another project",
  "menu.scheduledPrompts": "Scheduled prompts",
  "menu.loadingProjects": "Loading projects…",
  "menu.noProjects": "No other projects found.",
  "menu.projectsFailed": "Could not load projects. Try opening the menu again.",
  "dialog.searchProjects": "Search projects…",
  "status.moving": "Moving session…",
  "status.moved": "Session moved to the selected project.",
  "status.failed": "Could not move the session. Check the folder and try again.",
  "usage.quotasAndUsage": "Quotas and usage",
  "usage.providerQuotas": "Provider quotas",
  "usage.refreshing": "Refreshing…",
  "usage.authenticationExpired": "Authentication expired",
  "usage.windowFiveHours": "5-hour window",
  "usage.windowWeekly": "weekly window",
  "usage.resetPending": "Reset pending",
} as const

type MessageKey = keyof typeof english
type Messages = Readonly<Record<MessageKey, string>>

const portuguese = {
  "menu.sessionActions": "Ações",
  "menu.moveSession": "Mover sessão para outro projeto",
  "menu.scheduledPrompts": "Prompts agendados",
  "menu.loadingProjects": "Carregando projetos…",
  "menu.noProjects": "Nenhum outro projeto encontrado.",
  "menu.projectsFailed": "Não foi possível carregar os projetos. Tente abrir o menu novamente.",
  "dialog.searchProjects": "Buscar projetos…",
  "status.moving": "Movendo sessão…",
  "status.moved": "Sessão movida para o projeto selecionado.",
  "status.failed": "Não foi possível mover a sessão. Confira a pasta e tente novamente.",
  "usage.quotasAndUsage": "Cotas e uso",
  "usage.providerQuotas": "Cotas por provedor",
  "usage.refreshing": "Atualizando…",
  "usage.authenticationExpired": "Autenticação expirada",
  "usage.windowFiveHours": "janela de 5 horas",
  "usage.windowWeekly": "janela semanal",
  "usage.resetPending": "Renovação pendente",
} satisfies Messages

const portuguesePortugal = {
  "menu.sessionActions": "Ações",
  "menu.moveSession": "Mover sessão para outro projeto",
  "menu.scheduledPrompts": "Prompts agendados",
  "menu.loadingProjects": "A carregar projetos…",
  "menu.noProjects": "Não foram encontrados outros projetos.",
  "menu.projectsFailed": "Não foi possível carregar os projetos. Volte a abrir o menu.",
  "dialog.searchProjects": "Pesquisar projetos…",
  "status.moving": "A mover a sessão…",
  "status.moved": "Sessão movida para o projeto selecionado.",
  "status.failed": "Não foi possível mover a sessão. Verifique o projeto e tente novamente.",
  "usage.quotasAndUsage": "Quotas e utilização",
  "usage.providerQuotas": "Quotas por fornecedor",
  "usage.refreshing": "A atualizar…",
  "usage.authenticationExpired": "Autenticação expirada",
  "usage.windowFiveHours": "janela de 5 horas",
  "usage.windowWeekly": "janela semanal",
  "usage.resetPending": "Renovação pendente",
} satisfies Messages

const spanish = {
  "menu.sessionActions": "Acciones",
  "menu.moveSession": "Mover la sesión a otro proyecto",
  "menu.scheduledPrompts": "Prompts programados",
  "menu.loadingProjects": "Cargando proyectos…",
  "menu.noProjects": "No se encontraron otros proyectos.",
  "menu.projectsFailed": "No se pudieron cargar los proyectos. Intenta abrir el menú de nuevo.",
  "dialog.searchProjects": "Buscar proyectos…",
  "status.moving": "Moviendo la sesión…",
  "status.moved": "Sesión movida al proyecto seleccionado.",
  "status.failed": "No se pudo mover la sesión. Comprueba la carpeta e inténtalo de nuevo.",
  "usage.quotasAndUsage": "Cuotas y uso",
  "usage.providerQuotas": "Cuotas por proveedor",
  "usage.refreshing": "Actualizando…",
  "usage.authenticationExpired": "Autenticación caducada",
  "usage.windowFiveHours": "ventana de 5 horas",
  "usage.windowWeekly": "ventana semanal",
  "usage.resetPending": "Restablecimiento pendiente",
} satisfies Messages

const italian = {
  "menu.sessionActions": "Azioni",
  "menu.moveSession": "Sposta la sessione in un altro progetto",
  "menu.scheduledPrompts": "Prompt programmati",
  "menu.loadingProjects": "Caricamento dei progetti…",
  "menu.noProjects": "Nessun altro progetto trovato.",
  "menu.projectsFailed": "Impossibile caricare i progetti. Riapri il menu.",
  "dialog.searchProjects": "Cerca progetti…",
  "status.moving": "Spostamento della sessione…",
  "status.moved": "Sessione spostata nel progetto selezionato.",
  "status.failed": "Impossibile spostare la sessione. Controlla il progetto e riprova.",
  "usage.quotasAndUsage": "Quote e utilizzo",
  "usage.providerQuotas": "Quote del provider",
  "usage.refreshing": "Aggiornamento…",
  "usage.authenticationExpired": "Autenticazione scaduta",
  "usage.windowFiveHours": "finestra di 5 ore",
  "usage.windowWeekly": "finestra settimanale",
  "usage.resetPending": "Ripristino in sospeso",
} satisfies Messages

const french = {
  "menu.sessionActions": "Actions",
  "menu.moveSession": "Déplacer la session vers un autre projet",
  "menu.scheduledPrompts": "Prompts planifiés",
  "menu.loadingProjects": "Chargement des projets…",
  "menu.noProjects": "Aucun autre projet trouvé.",
  "menu.projectsFailed": "Impossible de charger les projets. Rouvrez le menu.",
  "dialog.searchProjects": "Rechercher des projets…",
  "status.moving": "Déplacement de la session…",
  "status.moved": "Session déplacée vers le projet sélectionné.",
  "status.failed": "Impossible de déplacer la session. Vérifiez le projet et réessayez.",
  "usage.quotasAndUsage": "Quotas et utilisation",
  "usage.providerQuotas": "Quotas du fournisseur",
  "usage.refreshing": "Actualisation…",
  "usage.authenticationExpired": "Authentification expirée",
  "usage.windowFiveHours": "fenêtre de 5 heures",
  "usage.windowWeekly": "fenêtre hebdomadaire",
  "usage.resetPending": "Réinitialisation en attente",
} satisfies Messages

const german = {
  "menu.sessionActions": "Aktionen",
  "menu.moveSession": "Sitzung in ein anderes Projekt verschieben",
  "menu.scheduledPrompts": "Geplante Prompts",
  "menu.loadingProjects": "Projekte werden geladen…",
  "menu.noProjects": "Keine weiteren Projekte gefunden.",
  "menu.projectsFailed": "Projekte konnten nicht geladen werden. Öffne das Menü erneut.",
  "dialog.searchProjects": "Projekte suchen…",
  "status.moving": "Sitzung wird verschoben…",
  "status.moved": "Sitzung wurde in das ausgewählte Projekt verschoben.",
  "status.failed": "Sitzung konnte nicht verschoben werden. Überprüfe das Projekt und versuche es erneut.",
  "usage.quotasAndUsage": "Kontingente und Nutzung",
  "usage.providerQuotas": "Anbieterkontingente",
  "usage.refreshing": "Wird aktualisiert…",
  "usage.authenticationExpired": "Authentifizierung abgelaufen",
  "usage.windowFiveHours": "5-Stunden-Fenster",
  "usage.windowWeekly": "Wochenfenster",
  "usage.resetPending": "Zurücksetzung ausstehend",
} satisfies Messages

const chineseSimplified = {
  "menu.sessionActions": "操作",
  "menu.moveSession": "将会话移动到另一个项目",
  "menu.scheduledPrompts": "计划提示",
  "menu.loadingProjects": "正在加载项目…",
  "menu.noProjects": "未找到其他项目。",
  "menu.projectsFailed": "无法加载项目。请重新打开菜单。",
  "dialog.searchProjects": "搜索项目…",
  "status.moving": "正在移动会话…",
  "status.moved": "会话已移动到所选项目。",
  "status.failed": "无法移动会话。请检查项目后重试。",
  "usage.quotasAndUsage": "配额和用量",
  "usage.providerQuotas": "提供商配额",
  "usage.refreshing": "正在刷新…",
  "usage.authenticationExpired": "身份验证已过期",
  "usage.windowFiveHours": "5 小时窗口",
  "usage.windowWeekly": "每周窗口",
  "usage.resetPending": "等待重置",
} satisfies Messages

const chineseTraditional = {
  "menu.sessionActions": "操作",
  "menu.moveSession": "將工作階段移至另一個專案",
  "menu.scheduledPrompts": "排程提示",
  "menu.loadingProjects": "正在載入專案…",
  "menu.noProjects": "找不到其他專案。",
  "menu.projectsFailed": "無法載入專案。請重新開啟選單。",
  "dialog.searchProjects": "搜尋專案…",
  "status.moving": "正在移動工作階段…",
  "status.moved": "工作階段已移至所選專案。",
  "status.failed": "無法移動工作階段。請檢查專案後再試一次。",
  "usage.quotasAndUsage": "配額與用量",
  "usage.providerQuotas": "提供者配額",
  "usage.refreshing": "正在更新…",
  "usage.authenticationExpired": "驗證已過期",
  "usage.windowFiveHours": "5 小時視窗",
  "usage.windowWeekly": "每週視窗",
  "usage.resetPending": "等待重設",
} satisfies Messages

const providerUsageTranslations = {
  "Cotas e uso": { en: "Quotas and usage", ptBR: "Cotas e uso", ptPT: "Quotas e utilização", es: "Cuotas y uso", it: "Quote e utilizzo", fr: "Quotas et utilisation", de: "Kontingente und Nutzung", zhHans: "配额和使用", zhHant: "配額和用量" },
  "Cotas": { en: "Quotas", ptBR: "Cotas", ptPT: "Quotas", es: "Cuotas", it: "Quote", fr: "Quotas", de: "Kontingente", zhHans: "配额", zhHant: "配額" },
  "Uso": { en: "Usage", ptBR: "Uso", ptPT: "Utilização", es: "Uso", it: "Utilizzo", fr: "Utilisation", de: "Nutzung", zhHans: "使用量", zhHant: "用量" },
  "Atualizar cotas e uso": { en: "Refresh quotas and usage", ptBR: "Atualizar cotas e uso", ptPT: "Atualizar cotas e uso", es: "Actualizar cuotas y uso", it: "Aggiorna quote e utilizzo", fr: "Mettre à jour les quotas et l'utilisation", de: "Kontingente und Nutzung aktualisieren", zhHans: "更新配额和使用情况", zhHant: "更新配額和使用情況" },
  "Consultando…": { en: "Checking…", ptBR: "Consultando…", ptPT: "Consultando…", es: "Consultando…", it: "Consulenza…", fr: "Consultant…", de: "Beratung…", zhHans: "咨询…", zhHant: "諮詢…" },
  "Falha na última consulta": { en: "Last check failed", ptBR: "Falha na última consulta", ptPT: "Falha na última consulta", es: "Falló la última consulta", it: "L'ultima query non è riuscita", fr: "La dernière requête a échoué", de: "Die letzte Abfrage ist fehlgeschlagen", zhHans: "上次查询失败", zhHant: "上次查詢失敗" },
  "Dados desatualizados": { en: "Outdated data", ptBR: "Dados desatualizados", ptPT: "Dados desatualizados", es: "Datos desactualizados", it: "Dati obsoleti", fr: "Données obsolètes", de: "Veraltete Daten", zhHans: "过时的数据", zhHant: "過時的數據" },
  "Consulta parcial": { en: "Partial check", ptBR: "Consulta parcial", ptPT: "Consulta parcial", es: "Consulta parcial", it: "Domanda parziale", fr: "Requête partielle", de: "Teilweise Abfrage", zhHans: "部分查询", zhHant: "部分查詢" },
  "Aguardando consulta": { en: "Waiting to check", ptBR: "Aguardando consulta", ptPT: "Aguardando consulta", es: "Esperando consulta", it: "In attesa di consultazione", fr: "En attente de consultation", de: "Warten auf Beratung", zhHans: "等待咨询", zhHant: "等待諮詢" },
  "última tentativa falhou": { en: "last attempt failed", ptBR: "última tentativa falhou", ptPT: "última tentativa falhou", es: "falló el último intento", it: "ultimo tentativo fallito", fr: "la dernière tentative a échoué", de: "letzter Versuch scheiterte", zhHans: "上次尝试失败", zhHant: "上次嘗試失敗" },
  "Cotas por provedor": { en: "Provider quotas", ptBR: "Cotas por provedor", ptPT: "Cotas por provedor", es: "Cuotas por proveedor", it: "Quote per fornitore", fr: "Quotas par fournisseur", de: "Kontingente pro Anbieter", zhHans: "每个提供商的配额", zhHant: "每個提供者的配額" },
  "Parcial": { en: "Partial", ptBR: "Parcial", ptPT: "Parcial", es: "Parcial", it: "Parziale", fr: "Partiel", de: "Teilweise", zhHans: "部分的", zhHant: "部分的" },
  "Desatualizado": { en: "Outdated", ptBR: "Desatualizado", ptPT: "Desatualizado", es: "Desactualizado", it: "Obsoleto", fr: "Dépassé", de: "Veraltet", zhHans: "过时的", zhHant: "過時的" },
  "Atualizando…": { en: "Refreshing…", ptBR: "Atualizando…", ptPT: "Atualizando…", es: "Actualizando…", it: "Aggiornamento…", fr: "Mise à jour…", de: "Aktualisierung…", zhHans: "正在更新…", zhHant: "正在更新…" },
  "Não foi possível carregar as cotas": { en: "Could not load quotas", ptBR: "Não foi possível carregar as cotas", ptPT: "Não foi possível carregar as cotas", es: "No se pudieron cargar las cuotas", it: "Impossibile caricare le quote", fr: "Impossible de charger les quotas", de: "Kontingente können nicht geladen werden", zhHans: "无法加载配额", zhHant: "無法加載配額" },
  "Tente novamente em instantes.": { en: "Try again in a moment.", ptBR: "Tente novamente em instantes.", ptPT: "Tente novamente em instantes.", es: "Inténtalo de nuevo en unos instantes.", it: "Per favore riprova tra un attimo.", fr: "Veuillez réessayer dans un instant.", de: "Bitte versuchen Sie es gleich noch einmal.", zhHans: "请稍后重试。", zhHant: "請稍後重試。" },
  "Tentar novamente": { en: "Try again", ptBR: "Tentar novamente", ptPT: "Tentar novamente", es: "Volver a intentar", it: "Riprova", fr: "Essayer à nouveau", de: "Versuchen Sie es erneut", zhHans: "再试一次", zhHant: "再試一次" },
  "Consultando limites": { en: "Checking limits", ptBR: "Consultando limites", ptPT: "Consultando limites", es: "Consultando límites", it: "Limiti di interrogazione", fr: "Limites des requêtes", de: "Grenzen abfragen", zhHans: "查询限制", zhHant: "查詢限制" },
  "Não foi possível atualizar. Exibindo os últimos dados válidos.": { en: "Could not refresh. Showing the last valid data.", ptBR: "Não foi possível atualizar. Exibindo os últimos dados válidos.", ptPT: "Não foi possível atualizar. Exibindo os últimos dados válidos.", es: "No se pudo actualizar. Se muestran los últimos datos válidos.", it: "Impossibile aggiornare. Visualizzazione degli ultimi dati validi.", fr: "Impossible de mettre à jour. Affichage des dernières données valides.", de: "Aktualisierung nicht möglich. Anzeige der letzten gültigen Daten.", zhHans: "无法更新。显示最后的有效数据。", zhHant: "無法更新。顯示最後的有效數據。" },
  "Nenhuma conta de provedor vinculada": { en: "No provider accounts linked", ptBR: "Nenhuma conta de provedor vinculada", ptPT: "Nenhuma conta de provedor vinculada", es: "No hay cuentas de proveedor vinculadas", it: "Nessun account fornitore collegato", fr: "Aucun compte de fournisseur lié", de: "Keine verknüpften Anbieterkonten", zhHans: "没有链接的提供商帐户", zhHant: "沒有連結的提供者帳戶" },
  "Conecte uma conta em Provedores para acompanhar as cotas disponíveis.": { en: "Connect an account in Providers to track available quotas.", ptBR: "Conecte uma conta em Provedores para acompanhar as cotas disponíveis.", ptPT: "Conecte uma conta em Provedores para acompanhar as cotas disponíveis.", es: "Conecta una cuenta en Proveedores para ver las cuotas disponibles.", it: "Connetti un account in Provider per tenere traccia delle quote disponibili.", fr: "Connectez un compte dans les fournisseurs pour suivre les quotas disponibles.", de: "Verbinden Sie ein Konto bei Anbietern, um verfügbare Kontingente zu verfolgen.", zhHans: "连接提供商中的帐户以跟踪可用配额。", zhHant: "連接提供者中的帳戶以追蹤可用配額。" },
  "Gerenciar contas": { en: "Manage accounts", ptBR: "Gerenciar contas", ptPT: "Gerenciar contas", es: "Administrar cuentas", it: "Gestisci gli account", fr: "Gérer les comptes", de: "Konten verwalten", zhHans: "管理账户", zhHant: "管理帳戶" },
  "Erro ao consultar as contas": { en: "Could not check accounts", ptBR: "Erro ao consultar as contas", ptPT: "Erro ao consultar as contas", es: "Error al consultar las cuentas", it: "Errore durante il controllo dei conti", fr: "Erreur lors de la vérification des comptes", de: "Fehler beim Überprüfen der Konten", zhHans: "检查账户时出错", zhHant: "檢查帳戶時出錯" },
  "E-mail não informado": { en: "Email not provided", ptBR: "E-mail não informado", ptPT: "E-mail não informado", es: "Correo no indicado", it: "E-mail non fornita", fr: "Email non fourni", de: "E-Mail nicht angegeben", zhHans: "未提供电子邮件", zhHant: "未提供電子郵件" },
  "A autenticação desta conta expirou. Reconecte para voltar a consultar os limites.": { en: "This account's authentication expired. Reconnect to check limits again.", ptBR: "A autenticação desta conta expirou. Reconecte para voltar a consultar os limites.", ptPT: "A autenticação desta conta expirou. Reconecte para voltar a consultar os limites.", es: "La autenticación de esta cuenta caducó. Vuelve a conectarla para consultar los límites.", it: "L'autenticazione per questo account è scaduta. Riconnettiti per verificare nuovamente i limiti.", fr: "L'authentification pour ce compte a expiré. Reconnectez-vous pour vérifier à nouveau les limites.", de: "Die Authentifizierung für dieses Konto ist abgelaufen. Stellen Sie die Verbindung erneut her, um die Grenzwerte erneut zu überprüfen.", zhHans: "该帐户的身份验证已过期。重新连接以再次检查限制。", zhHant: "該帳戶的身份驗證已過期。重新連接以再次檢查限制。" },
  "Esta conta precisa ser autenticada para consultar os limites.": { en: "This account must be authenticated to check its limits.", ptBR: "Esta conta precisa ser autenticada para consultar os limites.", ptPT: "Esta conta precisa ser autenticada para consultar os limites.", es: "Esta cuenta debe autenticarse para consultar sus límites.", it: "Questo account deve essere autenticato per verificare i limiti.", fr: "Ce compte doit être authentifié pour vérifier les limites.", de: "Dieses Konto muss authentifiziert werden, um die Limits zu überprüfen.", zhHans: "该帐户需要经过身份验证才能检查限制。", zhHant: "該帳戶需要經過身份驗證才能檢查限制。" },
  "Em uso": { en: "In use", ptBR: "Em uso", ptPT: "Em uso", es: "En uso", it: "In uso", fr: "Utilisé", de: "Im Einsatz", zhHans: "使用中", zhHant: "使用中" },
  "Apenas informativo; a conta ativa não muda automaticamente.": { en: "For information only; the active account does not change automatically.", ptBR: "Apenas informativo; a conta ativa não muda automaticamente.", ptPT: "Apenas informativo; a conta ativa não muda automaticamente.", es: "Solo informativo; la cuenta activa no cambia automáticamente.", it: "Solo informativo; l'account attivo non cambia automaticamente.", fr: "À titre informatif uniquement ; le compte actif ne change pas automatiquement.", de: "Nur zur Information; Das aktive Konto ändert sich nicht automatisch.", zhHans: "仅供参考；活动帐户不会自动更改。", zhHant: "僅供參考；活動帳戶不會自動變更。" },
  "Melhor disponibilidade": { en: "Most available", ptBR: "Melhor disponibilidade", ptPT: "Melhor disponibilidade", es: "Mayor disponibilidad", it: "Migliore disponibilità", fr: "Meilleure disponibilité", de: "Bessere Verfügbarkeit", zhHans: "更好的可用性", zhHant: "更好的可用性" },
  "Conta em uso": { en: "Account in use", ptBR: "Conta em uso", ptPT: "Conta em uso", es: "Cuenta en uso", it: "Conto in uso", fr: "Compte utilisé", de: "Konto wird verwendet", zhHans: "帐号正在使用中", zhHant: "帳號正在使用中" },
  "Usar": { en: "Use", ptBR: "Usar", ptPT: "Usar", es: "Usar", it: "Da usare", fr: "Pour utiliser", de: "Zu verwenden", zhHans: "使用", zhHant: "使用" },
  "Não foi possível consultar os limites desta conta.": { en: "Could not check this account's limits.", ptBR: "Não foi possível consultar os limites desta conta.", ptPT: "Não foi possível consultar os limites desta conta.", es: "No se pudieron consultar los límites de esta cuenta.", it: "Non è stato possibile verificare i limiti di questo conto.", fr: "Il n'a pas été possible de vérifier les limites de ce compte.", de: "Die Limits dieses Kontos konnten nicht überprüft werden.", zhHans: "无法检查该帐户的限制。", zhHant: "無法檢查該帳戶的限制。" },
  "Limites indisponíveis para esta conta.": { en: "Limits are unavailable for this account.", ptBR: "Limites indisponíveis para esta conta.", ptPT: "Limites indisponíveis para esta conta.", es: "Los límites de esta cuenta no están disponibles.", it: "Limiti non disponibili per questo account.", fr: "Limites indisponibles pour ce compte.", de: "Für dieses Konto sind keine Limits verfügbar.", zhHans: "此帐户没有限制。", zhHant: "此帳戶沒有限制。" },
  "Indisponível": { en: "Unavailable", ptBR: "Indisponível", ptPT: "Indisponível", es: "No disponible", it: "Non disponibile", fr: "Indisponible", de: "Nicht verfügbar", zhHans: "不可用", zhHant: "不可用" },
  "Não foi possível consultar as contas": { en: "Could not check accounts", ptBR: "Não foi possível consultar as contas", ptPT: "Não foi possível consultar as contas", es: "No se pudieron consultar las cuentas", it: "Impossibile consultare i conti", fr: "Impossible de consulter les comptes", de: "Konten können nicht abgerufen werden", zhHans: "无法查询账户", zhHant: "無法查詢帳戶" },
  "Carregando contas…": { en: "Loading accounts…", ptBR: "Carregando contas…", ptPT: "Carregando contas…", es: "Cargando cuentas…", it: "Caricamento account…", fr: "Chargement des comptes…", de: "Konten werden geladen…", zhHans: "正在加载帐户...", zhHant: "正在載入帳戶..." },
  "Nenhum provedor vinculado": { en: "No providers linked", ptBR: "Nenhum provedor vinculado", ptPT: "Nenhum provedor vinculado", es: "No hay proveedores vinculados", it: "Nessun fornitore collegato", fr: "Aucun fournisseur lié", de: "Keine verlinkten Anbieter", zhHans: "没有链接的提供商", zhHant: "沒有連結的提供者" },
  "conta": { en: "account", ptBR: "conta", ptPT: "conta", es: "cuenta", it: "account", fr: "compte", de: "Konto", zhHans: "帐户", zhHant: "帳戶" },
  "contas": { en: "accounts", ptBR: "contas", ptPT: "contas", es: "cuentas", it: "conti", fr: "comptes", de: "Konten", zhHans: "账户", zhHant: "帳戶" },
  "Uso no site": { en: "Usage website", ptBR: "Uso no site", ptPT: "Uso no site", es: "Uso en el sitio", it: "Utilizzo sul sito web", fr: "Utilisation sur le site", de: "Verwendung auf der Website", zhHans: "在网站上使用", zhHant: "在網站上使用" },
  "Adicionar provedores": { en: "Add providers", ptBR: "Adicionar provedores", ptPT: "Adicionar provedores", es: "Añadir proveedores", it: "Aggiungi fornitori", fr: "Ajouter des fournisseurs", de: "Anbieter hinzufügen", zhHans: "添加提供商", zhHant: "新增提供者" },
  "Autenticação necessária": { en: "Authentication required", ptBR: "Autenticação necessária", ptPT: "Autenticação necessária", es: "Se requiere autenticación", it: "Autenticazione richiesta", fr: "Authentification requise", de: "Authentifizierung erforderlich", zhHans: "需要身份验证", zhHant: "需要身份驗證" },
  "Não foi possível consultar o uso": { en: "Could not check usage", ptBR: "Não foi possível consultar o uso", ptPT: "Não foi possível consultar o uso", es: "No se pudo consultar el uso", it: "Impossibile interrogare l'utilizzo", fr: "Impossible d'interroger l'utilisation", de: "Die Nutzung konnte nicht abgefragt werden", zhHans: "无法查询使用情况", zhHant: "無法查詢使用情況" },
  "Tente novamente": { en: "Try again", ptBR: "Tente novamente", ptPT: "Tente novamente", es: "Volver a intentar", it: "Riprova", fr: "Essayer à nouveau", de: "Versuchen Sie es erneut", zhHans: "再试一次", zhHant: "再試一次" },
  "Resposta inválida da API de uso": { en: "Invalid usage API response", ptBR: "Resposta inválida da API de uso", ptPT: "Resposta inválida da API de uso", es: "Respuesta no válida de la API de uso", it: "Risposta API di utilizzo non valida", fr: "Réponse API d'utilisation non valide", de: "Ungültige Verwendungs-API-Antwort", zhHans: "无效使用 API 响应", zhHant: "無效使用 API 回應" },
  "Falha ao consultar o uso": { en: "Could not check usage", ptBR: "Falha ao consultar o uso", ptPT: "Falha ao consultar o uso", es: "No se pudo consultar el uso", it: "Impossibile eseguire la query sull'utilizzo", fr: "Échec de la requête d'utilisation", de: "Abfrage der Nutzung fehlgeschlagen", zhHans: "查询使用情况失败", zhHant: "查詢使用情況失敗" },
  "Falha de rede ao consultar o uso": { en: "Network error while checking usage", ptBR: "Falha de rede ao consultar o uso", ptPT: "Falha de rede ao consultar o uso", es: "Error de red al consultar el uso", it: "Errore di rete durante la query sull'utilizzo", fr: "Panne de réseau lors de l'interrogation de l'utilisation", de: "Netzwerkfehler beim Abfragen der Nutzung", zhHans: "查询使用情况时网络故障", zhHant: "查詢使用狀況時網路故障" },
  "Muitas consultas em pouco tempo; tente novamente em instantes": { en: "Too many requests; try again in a moment", ptBR: "Muitas consultas em pouco tempo; tente novamente em instantes", ptPT: "Muitas consultas em pouco tempo; tente novamente em instantes", es: "Demasiadas consultas; inténtalo de nuevo en unos instantes", it: "Tante domande in poco tempo; riprova tra un attimo", fr: "De nombreuses requêtes en peu de temps ; réessayez dans un instant", de: "Viele Anfragen in kurzer Zeit; Versuchen Sie es gleich noch einmal", zhHans: "短时间内多次查询；稍后再试", zhHant: "短時間內多次查詢；稍後再試" },
  "Falha ao consultar o provedor": { en: "Could not check provider", ptBR: "Falha ao consultar o provedor", ptPT: "Falha ao consultar o provedor", es: "No se pudo consultar el proveedor", it: "Impossibile interrogare il provider", fr: "Échec de l'interrogation du fournisseur", de: "Die Abfrage des Anbieters ist fehlgeschlagen", zhHans: "查询提供商失败", zhHant: "查詢提供者失敗" },
  "Autenticação expirada": { en: "Authentication expired", ptBR: "Autenticação expirada", ptPT: "Autenticação expirada", es: "Autenticación caducada", it: "Autenticazione scaduta", fr: "Authentification expirée", de: "Abgelaufene Authentifizierung", zhHans: "身份验证已过期", zhHant: "身份驗證已過期" },
  "Limite {count}": { en: "Limit {count}", ptBR: "Limite {count}", ptPT: "Limite {count}", es: "Límite {count}", it: "Limite {count}", fr: "Limite {count}", de: "{count}-Grenze", zhHans: "{count} 限制", zhHant: "{count} 限制" },
  " horas": { en: " hours", ptBR: " horas", ptPT: " horas", es: " horas", it: "ore", fr: "heures", de: "Std.", zhHans: "小时", zhHant: "小時" },
  " hora": { en: " hour", ptBR: " hora", ptPT: " hora", es: " hora", it: "tempo", fr: "temps", de: "Zeit", zhHans: "时间", zhHant: "時間" },
  " dias": { en: " days", ptBR: " dias", ptPT: " dias", es: " días", it: "giorni", fr: "jours", de: "Tage", zhHans: "天", zhHant: "天" },
  " dia": { en: " day", ptBR: " dia", ptPT: " dia", es: " día", it: "giorno", fr: "jour", de: "Tag", zhHans: "天", zhHant: "天" },
  "Informação indisponível": { en: "Information unavailable", ptBR: "Informação indisponível", ptPT: "Informação indisponível", es: "Información no disponible", it: "Informazioni non disponibili", fr: "Informations indisponibles", de: "Informationen nicht verfügbar", zhHans: "信息不可用", zhHant: "資訊不可用" },
  "Limites esgotados": { en: "Limits exhausted", ptBR: "Limites esgotados", ptPT: "Limites esgotados", es: "Límites agotados", it: "Limiti esauriti", fr: "Limites épuisées", de: "Grenzen ausgeschöpft", zhHans: "限制已用完", zhHant: "限制已用完" },
  "Semanal esgotado": { en: "Weekly limit exhausted", ptBR: "Semanal esgotado", ptPT: "Semanal esgotado", es: "Límite semanal agotado", it: "Esaurito settimanale", fr: "Hebdomadaire épuisé", de: "Wöchentlich ausverkauft", zhHans: "每周售完", zhHant: "每週售完" },
  "5h esgotado": { en: "5h limit exhausted", ptBR: "5h esgotado", ptPT: "5h esgotado", es: "Límite de 5 h agotado", it: "5h esaurito", fr: "5h complet", de: "5h ausverkauft", zhHans: "5小时售罄", zhHant: "5小時售罄" },
  "Limite esgotado": { en: "Limit exhausted", ptBR: "Limite esgotado", ptPT: "Limite esgotado", es: "Límite agotado", it: "Limite esaurito", fr: "Limite épuisée", de: "Limit erschöpft", zhHans: "限额已用完", zhHant: "限額已用完" },
  "Crítico": { en: "Critical", ptBR: "Crítico", ptPT: "Crítico", es: "Crítico", it: "Critico", fr: "Critique", de: "Kritisch", zhHans: "严重", zhHant: "嚴重" },
  "Limite próximo": { en: "Limit nearly reached", ptBR: "Limite próximo", ptPT: "Limite próximo", es: "Límite próximo", it: "Limite quasi raggiunto", fr: "Limite presque atteint", de: "Limit fast erreicht", zhHans: "即将达到限额", zhHant: "即將達到限額" },
  "Disponível": { en: "Available", ptBR: "Disponível", ptPT: "Disponível", es: "Disponible", it: "Disponibile", fr: "Disponible", de: "Verfügbar", zhHans: "可用的", zhHant: "可用的" },
  "Autenticado": { en: "Authenticated", ptBR: "Autenticado", ptPT: "Autenticado", es: "Autenticado", it: "Autenticato", fr: "Authentifié", de: "Authentifiziert", zhHans: "已认证", zhHant: "已認證" },
  "Requer autenticação": { en: "Authentication required", ptBR: "Requer autenticação", ptPT: "Requer autenticação", es: "Se requiere autenticación", it: "Richiede l'autenticazione", fr: "Nécessite une authentification", de: "Erfordert Authentifizierung", zhHans: "需要身份验证", zhHant: "需要身份驗證" },
  "Autenticação não verificada": { en: "Authentication unverified", ptBR: "Autenticação não verificada", ptPT: "Autenticação não verificada", es: "Autenticación no verificada", it: "Autenticazione non verificata", fr: "Authentification non vérifiée", de: "Authentifizierung nicht überprüft", zhHans: "身份验证未验证", zhHant: "身份驗證未驗證" },
  "conta sem e-mail": { en: "account without email", ptBR: "conta sem e-mail", ptPT: "conta sem e-mail", es: "cuenta sin correo", it: "account senza e-mail", fr: "compte sans email", de: "Konto ohne E-Mail", zhHans: "没有电子邮件的帐户", zhHant: "沒有電子郵件的帳戶" },
  "restante": { en: " remaining", ptBR: "restante", ptPT: "restante", es: " restante", it: "rimanente", fr: "restant", de: "übrig", zhHans: "剩余", zhHant: "剩餘" },
  "Renovação não informada": { en: "Reset time not provided", ptBR: "Renovação não informada", ptPT: "Hora de reposição não indicada", es: "No se indicó cuándo se restablece", it: "Ora di ripristino non indicata", fr: "Heure de réinitialisation non indiquée", de: "Zurücksetzungszeit nicht angegeben", zhHans: "未提供重置时间", zhHant: "未提供重設時間" },
  "Renovação pendente": { en: "Reset pending", ptBR: "Renovação pendente", ptPT: "Reposição pendente", es: "Restablecimiento pendiente", it: "Ripristino in sospeso", fr: "Réinitialisation en attente", de: "Zurücksetzung ausstehend", zhHans: "等待重置", zhHant: "等待重設" },
  "Hoje às {time}": { en: "Today at {time}", ptBR: "Hoje às {time}", ptPT: "Hoje às {time}", es: "Hoy a las {time}", it: "Oggi alle {time}", fr: "Aujourd’hui à {time}", de: "Heute um {time}", zhHans: "今天 {time}", zhHant: "今天 {time}" },
  "Amanhã às {time}": { en: "Tomorrow at {time}", ptBR: "Amanhã às {time}", ptPT: "Amanhã às {time}", es: "Mañana a las {time}", it: "Domani alle {time}", fr: "Demain à {time}", de: "Morgen um {time}", zhHans: "明天 {time}", zhHant: "明天 {time}" },
  " às ": { en: " at ", ptBR: " às ", ptPT: " às ", es: " a las ", it: " alle ", fr: " à ", de: " um ", zhHans: " ", zhHant: " " },
  "Ainda não consultado": { en: "Not checked yet", ptBR: "Ainda não consultado", ptPT: "Ainda não consultado", es: "Aún no consultado", it: "Non ancora consultato", fr: "Pas encore consulté", de: "Noch nicht konsultiert", zhHans: "尚未咨询", zhHant: "尚未諮詢" },
  "hoje às {time}": { en: "today at {time}", ptBR: "hoje às {time}", ptPT: "hoje às {time}", es: "hoy a las {time}", it: "oggi alle {time}", fr: "aujourd’hui à {time}", de: "heute um {time}", zhHans: "今天 {time}", zhHant: "今天 {time}" },
  "ontem às {time}": { en: "yesterday at {time}", ptBR: "ontem às {time}", ptPT: "ontem às {time}", es: "ayer a las {time}", it: "ieri alle {time}", fr: "hier à {time}", de: "gestern um {time}", zhHans: "昨天 {time}", zhHant: "昨天 {time}" },
  "em {date} às {time}": { en: "on {date} at {time}", ptBR: "em {date} às {time}", ptPT: "em {date} às {time}", es: "el {date} a las {time}", it: "il {date} alle {time}", fr: "le {date} à {time}", de: "am {date} um {time}", zhHans: "{date} {time}", zhHant: "{date} {time}" },
  "agora": { en: "just now", ptBR: "agora", ptPT: "agora", es: "ahora", it: "Ora", fr: "maintenant", de: "Jetzt", zhHans: "现在", zhHant: "現在" },
  "há {count}min": { en: "{count}m ago", ptBR: "há {count}min", ptPT: "há {count}min", es: "hace {count} min", it: "{count} min fa", fr: "il y a {count} min", de: "vor {count} Min.", zhHans: "{count}分钟前", zhHant: "{count}分鐘前" },
  "há {count}h": { en: "{count}h ago", ptBR: "há {count}h", ptPT: "há {count}h", es: "hace {count} h", it: "{count} h fa", fr: "il y a {count} h", de: "vor {count} Std.", zhHans: "{count}小时前", zhHant: "{count}小時前" },
  "há {count}d": { en: "{count}d ago", ptBR: "há {count}d", ptPT: "há {count}d", es: "hace {count} d", it: "{count} g fa", fr: "il y a {count} j", de: "vor {count} Tagen", zhHans: "{count}天前", zhHant: "{count}天前" },
  "Última atualização: {when} · {ago}": { en: "Last updated: {when} · {ago}", ptBR: "Última atualização: {when} · {ago}", ptPT: "Última atualização: {when} · {ago}", es: "Última actualización: {when} · {ago}", it: "Ultimo aggiornamento: {when} · {ago}", fr: "Dernière mise à jour : {when} · {ago}", de: "Letzte Aktualisierung: {when} · {ago}", zhHans: "最后更新：{when} · {ago}", zhHant: "最後更新：{when} · {ago}" },
  "horário não informado": { en: "time not provided", ptBR: "horário não informado", ptPT: "horário não informado", es: "hora no indicada", it: "orario non specificato", fr: "heure non précisée", de: "Zeit nicht angegeben", zhHans: "时间未指定", zhHant: "時間未指定" },
  "dados de hoje às {time}": { en: "data from today at {time}", ptBR: "dados de hoje às {time}", ptPT: "dados de hoje às {time}", es: "datos de hoy a las {time}", it: "dati di oggi alle {time}", fr: "données d’aujourd’hui à {time}", de: "Daten von heute um {time}", zhHans: "今天的数据 {time}", zhHant: "今天的數據 {time}" },
  "dados de ontem às {time}": { en: "data from yesterday at {time}", ptBR: "dados de ontem às {time}", ptPT: "dados de ontem às {time}", es: "datos de ayer a las {time}", it: "dati di ieri alle {time}", fr: "données d’hier à {time}", de: "Daten von gestern um {time}", zhHans: "昨天的数据 {time}", zhHant: "昨天的數據 {time}" },
  "dados de {date} às {time}": { en: "data from {date} at {time}", ptBR: "dados de {date} às {time}", ptPT: "dados de {date} às {time}", es: "datos del {date} a las {time}", it: "dati del {date} alle {time}", fr: "données du {date} à {time}", de: "Daten vom {date} um {time}", zhHans: "{date}的数据 {time}", zhHant: "{date}的數據 {time}" },
  "Nenhuma consulta bem-sucedida ainda": { en: "No successful queries yet", ptBR: "Nenhuma consulta bem-sucedida ainda", ptPT: "Nenhuma consulta bem-sucedida ainda", es: "Aún no hay consultas exitosas", it: "Nessuna query riuscita ancora", fr: "Aucune requête réussie pour l'instant", de: "Noch keine erfolgreichen Abfragen", zhHans: "尚未查询成功", zhHant: "尚未查詢成功" },
  "Dados parciais": { en: "Partial data", ptBR: "Dados parciais", ptPT: "Dados parciais", es: "Datos parciales", it: "Dati parziali", fr: "Données partielles", de: "Teildaten", zhHans: "部分数据", zhHant: "部分數據" },
  " restante": { en: "remaining", ptBR: " restante", ptPT: " restante", es: "restante", it: "rimanente", fr: "restant", de: "übrig", zhHans: "其余的", zhHant: "其餘的" },
  "Sessão {id}": { en: "Session {id}", ptBR: "Sessão {id}", ptPT: "Sessão {id}", es: "Sesión {id}", it: "Sessione {id}", fr: "Séance {id}", de: "Sitzung {id}", zhHans: "会话 {id}", zhHant: "會話 {id}" },
  "24 horas": { en: "24 hours", ptBR: "24 horas", ptPT: "24 horas", es: "24 horas", it: "24 ore", fr: "24 heures", de: "24 Stunden", zhHans: "24小时", zhHant: "24小時" },
  "7 dias": { en: "7 days", ptBR: "7 dias", ptPT: "7 dias", es: "7 dias", it: "7 giorni", fr: "7 jours", de: "7 Tage", zhHans: "7天", zhHant: "7天" },
  "30 dias": { en: "30 days", ptBR: "30 dias", ptPT: "30 dias", es: "30 dias", it: "30 giorni", fr: "30 jours", de: "30 Tage", zhHans: "30天", zhHant: "30天" },
  "90 dias": { en: "90 days", ptBR: "90 dias", ptPT: "90 dias", es: "90 dias", it: "90 giorni", fr: "90 jours", de: "90 Tage", zhHans: "90天", zhHant: "90天" },
  "Todo o período": { en: "The entire period", ptBR: "Todo o período", ptPT: "Todo o período", es: "todo el periodo", it: "L'intero periodo", fr: "Toute la période", de: "Der gesamte Zeitraum", zhHans: "整个时期", zhHant: "整個時期" },
  "Não foi possível carregar o histórico.": { en: "Unable to load history.", ptBR: "Não foi possível carregar o histórico.", ptPT: "Não foi possível carregar o histórico.", es: "No se puede cargar el historial.", it: "Impossibile caricare la cronologia.", fr: "Impossible de charger l'historique.", de: "Der Verlauf kann nicht geladen werden.", zhHans: "无法加载历史记录。", zhHant: "無法載入歷史記錄。" },
  "Cache lido": { en: "Cache read", ptBR: "Cache lido", ptPT: "Cache lido", es: "lectura de caché", it: "Lettura della cache", fr: "Lecture du cache", de: "Cache gelesen", zhHans: "缓存读取", zhHant: "快取讀取" },
  "Cache gravado": { en: "Recorded cache", ptBR: "Cache gravado", ptPT: "Cache gravado", es: "Caché grabado", it: "Cache registrata", fr: "Cache enregistré", de: "Aufgezeichneter Cache", zhHans: "记录缓存", zhHant: "記錄快取" },
  "Saída": { en: "Output", ptBR: "Saída", ptPT: "Saída", es: "Salida", it: "Output", fr: "Sortie", de: "Ausgabe", zhHans: "输出", zhHant: "輸出" },
  "Uso detalhado": { en: "Detailed Usage", ptBR: "Uso detalhado", ptPT: "Uso detalhado", es: "Uso detallado", it: "Utilizzo dettagliato", fr: "Utilisation détaillée", de: "Detaillierte Verwendung", zhHans: "详细使用方法", zhHant: "詳細使用方法" },
  "Histórico de sessões do OpenCode": { en: "OpenCode session history", ptBR: "Histórico de sessões do OpenCode", ptPT: "Histórico de sessões do OpenCode", es: "Historial de sesiones de OpenCode", it: "Cronologia delle sessioni OpenCode", fr: "Historique des sessions OpenCode", de: "OpenCode-Sitzungsverlauf", zhHans: "OpenCode 会话历史记录", zhHant: "OpenCode 會話歷史記錄" },
  "Período": { en: "Period", ptBR: "Período", ptPT: "Período", es: "Período", it: "Periodo", fr: "Période", de: "Zeitraum", zhHans: "时期", zhHant: "時期" },
  "Sessão + subagentes": { en: "Session + subagents", ptBR: "Sessão + subagentes", ptPT: "Sessão + subagentes", es: "Sesión + subagentes", it: "Sessione + subagenti", fr: "Session + sous-agents", de: "Sitzung + Subagenten", zhHans: "会话 + 子代理", zhHant: "會話 + 子代理" },
  "Carregando histórico…": { en: "Loading history…", ptBR: "Carregando histórico…", ptPT: "Carregando histórico…", es: "Cargando historial…", it: "Caricamento cronologia…", fr: "Chargement de l'historique…", de: "Verlauf wird geladen…", zhHans: "加载历史记录...", zhHant: "載入歷史記錄..." },
  "Nenhum dado de uso disponível.": { en: "No usage data available.", ptBR: "Nenhum dado de uso disponível.", ptPT: "Nenhum dado de uso disponível.", es: "No hay datos de uso disponibles.", it: "Nessun dato di utilizzo disponibile.", fr: "Aucune donnée d'utilisation disponible.", de: "Keine Nutzungsdaten verfügbar.", zhHans: "没有可用的使用数据。", zhHant: "沒有可用的使用數據。" },
  "Custo estimado": { en: "Estimated cost", ptBR: "Custo estimado", ptPT: "Custo estimado", es: "Costo estimado", it: "Costo stimato", fr: "Coût estimé", de: "Geschätzte Kosten", zhHans: "预计费用", zhHant: "預計費用" },
  "Tokens processados": { en: "Tokens processed", ptBR: "Tokens processados", ptPT: "Tokens processados", es: "Tokens procesados", it: "Token elaborati", fr: "Jetons traités", de: "Token verarbeitet", zhHans: "代币已处理", zhHant: "代幣已處理" },
  "Sessões": { en: "Sessions", ptBR: "Sessões", ptPT: "Sessões", es: "Sesiones", it: "Sessioni", fr: "Séances", de: "Sitzungen", zhHans: "会议", zhHant: "會議" },
  "Requisições": { en: "Requests", ptBR: "Requisições", ptPT: "Requisições", es: "Solicitudes", it: "Richieste", fr: "Demandes", de: "Anfragen", zhHans: "要求", zhHant: "要求" },
  "Tokens por tipo": { en: "Tokens by type", ptBR: "Tokens por tipo", ptPT: "Tokens por tipo", es: "Fichas por tipo", it: "Token per tipo", fr: "Jetons par type", de: "Token nach Typ", zhHans: "按类型划分的代币", zhHant: "按類型劃分的代幣" },
  "Divisão de tokens": { en: "Token split", ptBR: "Divisão de tokens", ptPT: "Divisão de tokens", es: "División de tokens", it: "Divisione del gettone", fr: "Partage de jetons", de: "Token-Split", zhHans: "代币分割", zhHant: "代幣分割" },
  "Atividade diária": { en: "Daily activity", ptBR: "Atividade diária", ptPT: "Atividade diária", es: "Actividad diaria", it: "Attività quotidiana", fr: "Activité quotidienne", de: "Tägliche Aktivität", zhHans: "日常活动", zhHant: "日常活動" },
  "O gráfico diário não é separado por provedor.": { en: "The daily chart is not separated by provider.", ptBR: "O gráfico diário não é separado por provedor.", ptPT: "O gráfico diário não é separado por provedor.", es: "El gráfico diario no está separado por proveedor.", it: "Il grafico giornaliero non è separato per fornitore.", fr: "Le graphique journalier n'est pas séparé par fournisseur.", de: "Das Tagesdiagramm ist nicht nach Anbietern getrennt.", zhHans: "日线图不按提供商分开。", zhHant: "日線圖不按提供者分開。" },
  "Nenhuma atividade neste período.": { en: "No activity during this period.", ptBR: "Nenhuma atividade neste período.", ptPT: "Nenhuma atividade neste período.", es: "Ninguna actividad durante este período.", it: "Nessuna attività durante questo periodo.", fr: "Aucune activité pendant cette période.", de: "Keine Aktivität in diesem Zeitraum.", zhHans: "在此期间没有任何活动。", zhHant: "在此期間沒有任何活動。" },
  "Etapas por dia": { en: "Steps per day", ptBR: "Etapas por dia", ptPT: "Etapas por dia", es: "Pasos por dia", it: "Passi al giorno", fr: "Pas par jour", de: "Schritte pro Tag", zhHans: "每天步数", zhHant: "每天步數" },
  "{count} etapas": { en: "{count} steps", ptBR: "{count} etapas", ptPT: "{count} etapas", es: "Pasos de {count}", it: "{count} passi", fr: "Étapes {count}", de: "{count} Schritte", zhHans: "{count} 步骤", zhHant: "{count} 步驟" },
  "Por provedor e modelo": { en: "By provider and model", ptBR: "Por provedor e modelo", ptPT: "Por provedor e modelo", es: "Por proveedor y modelo", it: "Per fornitore e modello", fr: "Par fournisseur et modèle", de: "Nach Anbieter und Modell", zhHans: "按提供商和型号", zhHant: "按提供者和型號" },
  "Sem uso de modelos neste período.": { en: "No use of models during this period.", ptBR: "Sem uso de modelos neste período.", ptPT: "Sem uso de modelos neste período.", es: "No se permiten modelos durante este período.", it: "Nessun utilizzo di modelli durante questo periodo.", fr: "Aucune utilisation de modèles pendant cette période.", de: "In diesem Zeitraum erfolgt kein Einsatz von Modellen.", zhHans: "在此期间没有使用模型。", zhHant: "在此期間沒有使用模型。" },
  "Uso por modelo": { en: "Usage by model", ptBR: "Uso por modelo", ptPT: "Uso por modelo", es: "Uso por modelo", it: "Utilizzo per modello", fr: "Utilisation par modèle", de: "Verwendung nach Modell", zhHans: "按型号使用", zhHant: "按型號使用" },
  "Sem preço": { en: "Unpriced", ptBR: "Sem preço", ptPT: "Sem preço", es: "Sin precio", it: "Senza prezzo", fr: "Sans prix", de: "Ohne Preis", zhHans: "未定价", zhHant: "未定價" },
  "Custos são estimativas registradas pelo OpenCode; podem não refletir créditos ou preços negociados.": { en: "Costs are estimates recorded by OpenCode; may not reflect credits or negotiated prices.", ptBR: "Custos são estimativas registradas pelo OpenCode; podem não refletir créditos ou preços negociados.", ptPT: "Custos são estimativas registradas pelo OpenCode; podem não refletir créditos ou preços negociados.", es: "Los costos son estimaciones registradas por OpenCode; Es posible que no reflejen créditos o precios negociados.", it: "I costi sono stime registrate da OpenCode; potrebbero non riflettere crediti o prezzi negoziati.", fr: "Les coûts sont des estimations enregistrées par OpenCode ; peut ne pas refléter les crédits ou les prix négociés.", de: "Bei den Kosten handelt es sich um von OpenCode erfasste Schätzungen; spiegelt möglicherweise keine Gutschriften oder ausgehandelten Preise wider.", zhHans: "成本是 OpenCode 记录的估计值；可能不反映积分或协商价格。", zhHant: "成本是 OpenCode 記錄的估計值；可能不反映積分或協商價格。" },
  "Conta do provedor alterada": { en: "Provider account changed", ptBR: "Conta do provedor alterada", ptPT: "Conta do fornecedor alterada", es: "Cuenta del proveedor cambiada", it: "Account del provider modificato", fr: "Compte fournisseur modifié", de: "Anbieterkonto geändert", zhHans: "提供商帐户已更改", zhHant: "提供者帳戶已變更" },
  "Não foi possível trocar a conta": { en: "Unable to change account", ptBR: "Não foi possível trocar a conta", ptPT: "Não foi possível trocar a conta", es: "No se puede cambiar de cuenta", it: "Impossibile cambiare account", fr: "Impossible de changer de compte", de: "Konto kann nicht geändert werden", zhHans: "无法更改帐户", zhHant: "無法變更帳戶" },
  "Cotas por provedor indisponíveis": { en: "Quotas per provider unavailable", ptBR: "Cotas por provedor indisponíveis", ptPT: "Cotas por provedor indisponíveis", es: "Cuotas por proveedor no disponibles", it: "Quote per fornitore non disponibili", fr: "Quotas par fournisseur indisponibles", de: "Kontingente pro Anbieter nicht verfügbar", zhHans: "每个提供商的配额不可用", zhHant: "每個提供者的配額不可用" },
  "Cota indisponível": { en: "Quota unavailable", ptBR: "Cota indisponível", ptPT: "Cota indisponível", es: "Cuota no disponible", it: "Quota non disponibile", fr: "Quota indisponible", de: "Kontingent nicht verfügbar", zhHans: "配额不可用", zhHant: "配額不可用" },
  "janela de 5 horas": { en: "5 hour window", ptBR: "janela de 5 horas", ptPT: "janela de 5 horas", es: "ventana de 5 horas", it: "Finestra di 5 ore", fr: "Fenêtre de 5 heures", de: "5-Stunden-Fenster", zhHans: "5小时窗口", zhHant: "5小時窗口" },
  "janela semanal": { en: "weekly window", ptBR: "janela semanal", ptPT: "janela semanal", es: "ventana semanal", it: "finestra settimanale", fr: "fenêtre hebdomadaire", de: "wöchentliches Fenster", zhHans: "每周窗口", zhHant: "每週視窗" },
  "reiniciada": { en: "reset", ptBR: "reiniciada", ptPT: "reiniciada", es: "restablecida", it: "ripristinata", fr: "réinitialisée", de: "zurückgesetzt", zhHans: "已重置", zhHant: "已重設" },
} as const

const scheduledPromptTranslations = {
  "panel.title": ["Scheduled prompts", "Prompts agendados", "Prompts agendados", "Prompts programados", "Prompt programmati", "Prompts planifiés", "Geplante Prompts", "计划提示", "排程提示"],
  "panel.description": ["Create prompts to run in a chat later.", "Crie prompts para executar em uma conversa mais tarde.", "Crie prompts para executar numa conversa mais tarde.", "Crea prompts para ejecutarlos más tarde en un chat.", "Crea prompt da eseguire più tardi in una chat.", "Créez des prompts à exécuter plus tard dans une conversation.", "Erstelle Prompts, die später in einem Chat ausgeführt werden.", "创建稍后在聊天中运行的提示。", "建立稍後在聊天中執行的提示。"],
  "panel.refresh": ["Refresh", "Atualizar", "Atualizar", "Actualizar", "Aggiorna", "Actualiser", "Aktualisieren", "刷新", "重新整理"],
  "panel.create": ["Create prompt", "Criar prompt", "Criar prompt", "Crear prompt", "Crea prompt", "Créer un prompt", "Prompt erstellen", "创建提示", "建立提示"],
  "panel.empty": ["No scheduled prompts yet.", "Nenhum prompt agendado ainda.", "Ainda não há prompts agendados.", "Aún no hay prompts programados.", "Non ci sono ancora prompt programmati.", "Aucun prompt planifié pour le moment.", "Noch keine geplanten Prompts.", "尚无计划提示。", "尚無排程提示。"],
  "panel.aria": ["Scheduled prompts", "Prompts agendados", "Prompts agendados", "Prompts programados", "Prompt programmati", "Prompts planifiés", "Geplante Prompts", "计划提示", "排程提示"],
  "panel.count": ["{count} scheduled prompts", "{count} prompts agendados", "{count} prompts agendados", "{count} prompts programados", "{count} prompt programmati", "{count} tâches planifiées", "{count} geplante Prompts", "{count} 个计划提示", "{count} 個排程提示"],
  "panel.loading": ["Loading scheduled prompts…", "Carregando prompts agendados…", "A carregar prompts agendados…", "Cargando prompts programados…", "Caricamento dei prompt programmati…", "Chargement des prompts planifiés…", "Geplante Prompts werden geladen…", "正在加载计划提示…", "正在載入排程提示…"],
  "panel.openChat": ["Open a chat to manage scheduled prompts.", "Abra uma conversa para gerenciar prompts agendados.", "Abra uma conversa para gerir prompts agendados.", "Abre un chat para gestionar los prompts programados.", "Apri una chat per gestire i prompt programmati.", "Ouvrez une conversation pour gérer les prompts planifiés.", "Öffne einen Chat, um geplante Prompts zu verwalten.", "打开聊天以管理计划提示。", "開啟聊天以管理排程提示。"],
  "error.refresh": ["Could not load scheduled prompts.", "Não foi possível carregar os prompts agendados.", "Não foi possível carregar os prompts agendados.", "No se pudieron cargar los prompts programados.", "Impossibile caricare i prompt programmati.", "Impossible de charger les prompts planifiés.", "Geplante Prompts konnten nicht geladen werden.", "无法加载计划提示。", "無法載入排程提示。"],
  "error.sessions": ["Could not load chats.", "Não foi possível carregar as conversas.", "Não foi possível carregar as conversas.", "No se pudieron cargar los chats.", "Impossibile caricare le chat.", "Impossible de charger les conversations.", "Chats konnten nicht geladen werden.", "无法加载聊天。", "無法載入聊天。"],
  "error.save": ["Enter a title, prompt, and destination chat.", "Informe um título, prompt e conversa de destino.", "Indique um título, prompt e conversa de destino.", "Introduce un título, un prompt y un chat de destino.", "Inserisci un titolo, un prompt e una chat di destinazione.", "Saisissez un titre, un prompt et une conversation de destination.", "Gib einen Titel, Prompt und Ziel-Chat ein.", "请输入标题、提示和目标聊天。", "請輸入標題、提示和目標聊天。"],
  "error.saveFailed": ["Could not save the scheduled prompt.", "Não foi possível salvar o prompt agendado.", "Não foi possível guardar o prompt agendado.", "No se pudo guardar el prompt programado.", "Impossibile salvare il prompt programmato.", "Impossible d’enregistrer le prompt planifié.", "Der geplante Prompt konnte nicht gespeichert werden.", "无法保存计划提示。", "無法儲存排程提示。"],
  "error.status": ["Could not update prompt status.", "Não foi possível atualizar o status do prompt.", "Não foi possível atualizar o estado do prompt.", "No se pudo actualizar el estado del prompt.", "Impossibile aggiornare lo stato del prompt.", "Impossible de mettre à jour l’état du prompt.", "Prompt-Status konnte nicht aktualisiert werden.", "无法更新提示状态。", "無法更新提示狀態。"],
  "error.run": ["Could not run the prompt.", "Não foi possível executar o prompt.", "Não foi possível executar o prompt.", "No se pudo ejecutar el prompt.", "Impossibile eseguire il prompt.", "Impossible d’exécuter le prompt.", "Prompt konnte nicht ausgeführt werden.", "无法运行提示。", "無法執行提示。"],
  "error.delete": ["Could not delete the prompt.", "Não foi possível excluir o prompt.", "Não foi possível eliminar o prompt.", "No se pudo eliminar el prompt.", "Impossibile eliminare il prompt.", "Impossible de supprimer le prompt.", "Prompt konnte nicht gelöscht werden.", "无法删除提示。", "無法刪除提示。"],
  "form.edit": ["Edit scheduled prompt", "Editar prompt agendado", "Editar prompt agendado", "Editar prompt programado", "Modifica prompt programmato", "Modifier le prompt planifié", "Geplanten Prompt bearbeiten", "编辑计划提示", "編輯排程提示"],
  "form.new": ["New scheduled prompt", "Novo prompt agendado", "Novo prompt agendado", "Nuevo prompt programado", "Nuovo prompt programmato", "Nouveau prompt planifié", "Neuer geplanter Prompt", "新建计划提示", "新增排程提示"],
  "form.description": ["Choose what to send, when to run it, and which chat to use.", "Escolha o que enviar, quando executar e qual conversa usar.", "Escolha o que enviar, quando executar e que conversa utilizar.", "Elige qué enviar, cuándo ejecutarlo y qué chat usar.", "Scegli cosa inviare, quando eseguirlo e quale chat usare.", "Choisissez le contenu, le moment d’exécution et la conversation à utiliser.", "Lege fest, was wann und in welchem Chat gesendet wird.", "选择要发送的内容、运行时间和使用的聊天。", "選擇要傳送的內容、執行時間和使用的聊天。"],
  "form.saving": ["Saving…", "Salvando…", "A guardar…", "Guardando…", "Salvataggio…", "Enregistrement…", "Wird gespeichert…", "正在保存…", "正在儲存…"],
  "form.save": ["Save prompt", "Salvar prompt", "Guardar prompt", "Guardar prompt", "Salva prompt", "Enregistrer le prompt", "Prompt speichern", "保存提示", "儲存提示"],
  "form.cancel": ["Cancel", "Cancelar", "Cancelar", "Cancelar", "Annulla", "Annuler", "Abbrechen", "取消", "取消"],
  "form.title": ["Title", "Título", "Título", "Título", "Titolo", "Titre", "Titel", "标题", "標題"],
  "form.chat": ["Chat", "Conversa", "Conversa", "Chat", "Chat", "Conversation", "Chat", "聊天", "聊天"],
  "form.chooseChat": ["Choose a chat…", "Escolha uma conversa…", "Escolha uma conversa…", "Elige un chat…", "Scegli una chat…", "Choisissez une conversation…", "Chat auswählen…", "选择聊天…", "選擇聊天…"],
  "form.searchChats": ["Search chats by title, ID, or server…", "Buscar conversas por título, ID ou servidor…", "Pesquisar conversas por título, ID ou servidor…", "Buscar chats por título, ID o servidor…", "Cerca chat per titolo, ID o server…", "Rechercher des conversations par titre, ID ou serveur…", "Chats nach Titel, ID oder Server suchen…", "按标题、ID 或服务器搜索聊天…", "依標題、ID 或伺服器搜尋聊天…"],
  "form.noChats": ["No chats available.", "Nenhuma conversa disponível.", "Nenhuma conversa disponível.", "No hay chats disponibles.", "Nessuna chat disponibile.", "Aucune conversation disponible.", "Keine Chats verfügbar.", "没有可用的聊天。", "沒有可用的聊天。"],
  "form.noMatchingChats": ["No chats match your search.", "Nenhuma conversa corresponde à busca.", "Nenhuma conversa corresponde à pesquisa.", "Ningún chat coincide con la búsqueda.", "Nessuna chat corrisponde alla ricerca.", "Aucune conversation ne correspond à votre recherche.", "Keine Chats entsprechen der Suche.", "没有符合搜索条件的聊天。", "沒有符合搜尋條件的聊天。"],
  "form.loadingChats": ["Loading chats…", "Carregando conversas…", "A carregar conversas…", "Cargando chats…", "Caricamento chat…", "Chargement des conversations…", "Chats werden geladen…", "正在加载聊天…", "正在載入聊天…"],
  "form.prompt": ["Prompt", "Prompt", "Prompt", "Prompt", "Prompt", "Prompt", "Prompt", "提示", "提示"],
  "form.schedule": ["Schedule", "Agendamento", "Agendamento", "Programación", "Pianificazione", "Planification", "Zeitplan", "计划", "排程"],
  "form.scheduleType": ["Schedule type", "Tipo de agendamento", "Tipo de agendamento", "Tipo de programación", "Tipo di pianificazione", "Type de planification", "Zeitplantyp", "计划类型", "排程類型"],
  "form.interval": ["Repeating interval", "Intervalo recorrente", "Intervalo recorrente", "Intervalo recurrente", "Intervallo ricorrente", "Intervalle récurrent", "Wiederholungsintervall", "重复间隔", "重複間隔"],
  "form.once": ["Run once", "Executar uma vez", "Executar uma vez", "Ejecutar una vez", "Esegui una volta", "Exécuter une fois", "Einmal ausführen", "运行一次", "執行一次"],
  "form.intervalMinutes": ["Interval (minutes)", "Intervalo (minutos)", "Intervalo (minutos)", "Intervalo (minutos)", "Intervallo (minuti)", "Intervalle (minutes)", "Intervall (Minuten)", "间隔（分钟）", "間隔（分鐘）"],
  "form.localDateTime": ["Local date and time", "Data e hora local", "Data e hora local", "Fecha y hora local", "Data e ora locali", "Date et heure locales", "Lokales Datum und Uhrzeit", "本地日期和时间", "本機日期和時間"],
  "form.invalidInterval": ["Enter a whole number of minutes from 1 to 43,200.", "Informe um número inteiro de minutos entre 1 e 43.200.", "Indique um número inteiro de minutos entre 1 e 43 200.", "Introduce un número entero de minutos entre 1 y 43.200.", "Inserisci un numero intero di minuti da 1 a 43.200.", "Saisissez un nombre entier de minutes entre 1 et 43 200.", "Gib eine ganze Minutenzahl von 1 bis 43.200 ein.", "请输入 1 到 43,200 之间的整数分钟数。", "請輸入 1 到 43,200 之間的整數分鐘數。"],
  "form.invalidDate": ["Choose a future date and time.", "Escolha uma data e hora futuras.", "Escolha uma data e hora futuras.", "Elige una fecha y hora futuras.", "Scegli una data e un'ora future.", "Choisissez une date et une heure ultérieures.", "Wähle ein Datum und eine Uhrzeit in der Zukunft.", "请选择未来的日期和时间。", "請選擇未來的日期和時間。"],
  "form.destination": ["Send response to", "Enviar resposta para", "Enviar resposta para", "Enviar respuesta a", "Invia la risposta a", "Envoyer la réponse à", "Antwort senden an", "将回复发送到", "將回覆傳送到"],
  "form.destinationTarget": ["This chat", "Esta conversa", "Esta conversa", "Este chat", "Questa chat", "Cette conversation", "Dieser Chat", "此聊天", "此聊天"],
  "form.destinationTask": ["A persistent task chat", "Uma conversa persistente da tarefa", "Uma conversa persistente da tarefa", "Un chat persistente de la tarea", "Una chat persistente dell'attività", "Une conversation persistante de la tâche", "Einen dauerhaften Aufgaben-Chat", "任务的持久聊天", "任務的持續聊天"],
  "form.destinationNew": ["A new chat", "Uma nova conversa", "Uma nova conversa", "Un chat nuevo", "Una nuova chat", "Une nouvelle conversation", "Einen neuen Chat", "新聊天", "新聊天"],
  "form.busyPolicy": ["If the chat is busy", "Se a conversa estiver ocupada", "Se a conversa estiver ocupada", "Si el chat está ocupado", "Se la chat è occupata", "Si la conversation est occupée", "Wenn der Chat beschäftigt ist", "如果聊天正忙", "如果聊天忙碌"],
  "form.queue": ["Queue until idle", "Aguardar até ficar ociosa", "Aguardar até ficar inativa", "Esperar hasta que esté inactivo", "Metti in coda finché è inattiva", "Mettre en attente jusqu’à ce qu’elle soit inactive", "Bis zur Inaktivität in die Warteschlange stellen", "排队等待空闲", "排隊等候閒置"],
  "form.skip": ["Skip this run", "Ignorar esta execução", "Ignorar esta execução", "Omitir esta ejecución", "Salta questa esecuzione", "Ignorer cette exécution", "Diesen Lauf überspringen", "跳过本次运行", "略過此次執行"],
  "session.server": ["Server: {server}", "Servidor: {server}", "Servidor: {server}", "Servidor: {server}", "Server: {server}", "Serveur : {server}", "Server: {server}", "服务器：{server}", "伺服器：{server}"],
  "destination.selected": ["Reply in {chat}", "Responder em {chat}", "Responder em {chat}", "Responder en {chat}", "Rispondi in {chat}", "Répondre dans {chat}", "In {chat} antworten", "在 {chat} 中回复", "在 {chat} 中回覆"],
  "destination.persistent": ["Reply in {chat} and keep task context in {child}", "Responder em {chat} e manter o contexto da tarefa em {child}", "Responder em {chat} e manter o contexto da tarefa em {child}", "Responder en {chat} y mantener el contexto de la tarea en {child}", "Rispondi in {chat} e mantieni il contesto dell'attività in {child}", "Répondre dans {chat} et conserver le contexte de la tâche dans {child}", "In {chat} antworten und den Aufgabenkontext in {child} behalten", "在 {chat} 中回复，并在 {child} 中保留任务上下文", "在 {chat} 中回覆，並在 {child} 中保留任務脈絡"],
  "destination.persistentNew": ["Reply in {chat} and create a task chat", "Responder em {chat} e criar uma conversa da tarefa", "Responder em {chat} e criar uma conversa da tarefa", "Responder en {chat} y crear un chat de tarea", "Rispondi in {chat} e crea una chat per l'attività", "Répondre dans {chat} et créer une conversation dédiée à la tâche", "In {chat} antworten und einen Aufgaben-Chat erstellen", "在 {chat} 中回复并创建任务聊天", "在 {chat} 中回覆並建立任務聊天"],
  "destination.new": ["Reply in a new chat linked to {chat}", "Responder em uma nova conversa vinculada a {chat}", "Responder numa nova conversa associada a {chat}", "Responder en un chat nuevo vinculado a {chat}", "Rispondi in una nuova chat collegata a {chat}", "Répondre dans une nouvelle conversation liée à {chat}", "In einem neuen, mit {chat} verknüpften Chat antworten", "在与 {chat} 关联的新聊天中回复", "在與 {chat} 關聯的新聊天中回覆"],
  "destination.last": [" · Last chat: {chat}", " · Última conversa: {chat}", " · Última conversa: {chat}", " · Último chat: {chat}", " · Ultima chat: {chat}", " · Dernière conversation : {chat}", " · Letzter Chat: {chat}", " · 上次聊天：{chat}", " · 上次聊天：{chat}"],
  "schedule.interval": ["Every {minutes} minutes", "A cada {minutes} minutos", "A cada {minutes} minutos", "Cada {minutes} minutos", "Ogni {minutes} minuti", "Toutes les {minutes} minutes", "Alle {minutes} Minuten", "每 {minutes} 分钟", "每 {minutes} 分鐘"],
  "schedule.once": ["Once at the scheduled time", "Uma vez no horário agendado", "Uma vez à hora agendada", "Una vez a la hora programada", "Una volta all'orario previsto", "Une fois à l’heure prévue", "Einmal zum geplanten Zeitpunkt", "在计划时间运行一次", "在排定時間執行一次"],
  "busy.queue": ["Wait until the chat is idle", "Aguardar até a conversa ficar ociosa", "Aguardar até a conversa ficar inativa", "Esperar hasta que el chat esté inactivo", "Attendi finché la chat è inattiva", "Attendre que la conversation soit inactive", "Warten, bis der Chat inaktiv ist", "等待聊天空闲", "等待聊天閒置"],
  "busy.skip": ["Skip if the chat is busy", "Ignorar se a conversa estiver ocupada", "Ignorar se a conversa estiver ocupada", "Omitir si el chat está ocupado", "Salta se la chat è occupata", "Ignorer si la conversation est occupée", "Überspringen, wenn der Chat beschäftigt ist", "聊天忙碌时跳过", "聊天忙碌時略過"],
  "message.label": ["Prompt: {prompt}", "Prompt: {prompt}", "Prompt: {prompt}", "Prompt: {prompt}", "Prompt: {prompt}", "Prompt : {prompt}", "Prompt: {prompt}", "提示：{prompt}", "提示：{prompt}"],
  "task.active": ["Active", "Ativo", "Ativo", "Activo", "Attivo", "Actif", "Aktiv", "运行中", "執行中"],
  "task.paused": ["Paused", "Pausado", "Em pausa", "En pausa", "In pausa", "En pause", "Pausiert", "已暂停", "已暫停"],
  "task.done": ["Done", "Concluído", "Concluído", "Hecho", "Completato", "Terminé", "Erledigt", "已完成", "已完成"],
  "task.next": ["Next run", "Próxima execução", "Próxima execução", "Próxima ejecución", "Prossima esecuzione", "Prochaine exécution", "Nächster Lauf", "下次运行", "下次執行"],
  "task.pause": ["Pause", "Pausar", "Pausar", "Pausar", "Metti in pausa", "Mettre en pause", "Pausieren", "暂停", "暫停"],
  "task.resume": ["Resume", "Retomar", "Retomar", "Reanudar", "Riprendi", "Reprendre", "Fortsetzen", "恢复", "繼續"],
  "task.edit": ["Edit", "Editar", "Editar", "Editar", "Modifica", "Modifier", "Bearbeiten", "编辑", "編輯"],
  "task.runNow": ["Run now", "Executar agora", "Executar agora", "Ejecutar ahora", "Esegui ora", "Exécuter maintenant", "Jetzt ausführen", "立即运行", "立即執行"],
  "task.delete": ["Delete", "Excluir", "Eliminar", "Eliminar", "Elimina", "Supprimer", "Löschen", "删除", "刪除"],
  "task.deleteConfirm": ["Delete “{title}”?", "Excluir “{title}”?", "Eliminar “{title}”?", "¿Eliminar “{title}”?", "Eliminare “{title}”?", "Supprimer « {title} » ?", "„{title}“ löschen?", "删除“{title}”？", "刪除「{title}」？"],
  "task.actions": ["Actions for {title}", "Ações de {title}", "Ações de {title}", "Acciones de {title}", "Azioni per {title}", "Actions pour {title}", "Aktionen für {title}", "{title} 的操作", "{title} 的操作"],
  "history.title": ["Run history ({count})", "Histórico de execuções ({count})", "Histórico de execuções ({count})", "Historial de ejecuciones ({count})", "Cronologia esecuzioni ({count})", "Historique des exécutions ({count})", "Ausführungsverlauf ({count})", "运行记录（{count}）", "執行記錄（{count}）"],
  "history.queued": ["Queued", "Na fila", "Em fila", "En cola", "In coda", "En attente", "In Warteschlange", "已排队", "已排隊"],
  "history.completed": ["Completed", "Concluído", "Concluído", "Completado", "Completato", "Terminé", "Abgeschlossen", "已完成", "已完成"],
  "history.destination": ["Chat: ", "Conversa: ", "Conversa: ", "Chat: ", "Chat: ", "Conversation : ", "Chat: ", "聊天：", "聊天："],
  "reason.already-running": ["This prompt is already running.", "Este prompt já está em execução.", "Este prompt já está em execução.", "Este prompt ya se está ejecutando.", "Questo prompt è già in esecuzione.", "Ce prompt est déjà en cours d’exécution.", "Dieser Prompt wird bereits ausgeführt.", "此提示已在运行。", "此提示已在執行。"],
  "reason.accepted-by-session": ["The chat accepted the prompt.", "A conversa aceitou o prompt.", "A conversa aceitou o prompt.", "El chat aceptó el prompt.", "La chat ha accettato il prompt.", "La conversation a accepté le prompt.", "Der Chat hat den Prompt angenommen.", "聊天已接受提示。", "聊天已接受提示。"],
  "reason.session-became-idle": ["The chat became idle before the prompt ran.", "A conversa ficou ociosa antes da execução do prompt.", "A conversa ficou inativa antes da execução do prompt.", "El chat quedó inactivo antes de ejecutar el prompt.", "La chat è diventata inattiva prima dell'esecuzione del prompt.", "La conversation est devenue inactive avant l’exécution du prompt.", "Der Chat wurde inaktiv, bevor der Prompt ausgeführt wurde.", "提示运行前聊天已空闲。", "提示執行前聊天已閒置。"],
  "reason.activity-unverifiable": ["Could not verify chat activity.", "Não foi possível verificar a atividade da conversa.", "Não foi possível verificar a atividade da conversa.", "No se pudo verificar la actividad del chat.", "Impossibile verificare l'attività della chat.", "Impossible de vérifier l’activité de la conversation.", "Chat-Aktivität konnte nicht überprüft werden.", "无法验证聊天活动。", "無法驗證聊天活動。"],
  "reason.session-not-idle": ["The chat is still active.", "A conversa ainda está ativa.", "A conversa ainda está ativa.", "El chat sigue activo.", "La chat è ancora attiva.", "La conversation est toujours active.", "Der Chat ist noch aktiv.", "聊天仍处于活动状态。", "聊天仍在活動。"],
  "reason.session-unavailable": ["The chat is unavailable.", "A conversa está indisponível.", "A conversa está indisponível.", "El chat no está disponible.", "La chat non è disponibile.", "La conversation est indisponible.", "Der Chat ist nicht verfügbar.", "聊天不可用。", "聊天無法使用。"],
  "reason.execution-error": ["The prompt failed to run.", "Falha ao executar o prompt.", "Falha ao executar o prompt.", "No se pudo ejecutar el prompt.", "Esecuzione del prompt non riuscita.", "L’exécution du prompt a échoué.", "Der Prompt konnte nicht ausgeführt werden.", "提示运行失败。", "提示執行失敗。"],
  "reason.missed-while-offline": ["This run was missed while the app was offline.", "Esta execução foi perdida enquanto o aplicativo estava offline.", "Esta execução foi perdida enquanto a aplicação estava offline.", "Se perdió esta ejecución mientras la aplicación estaba desconectada.", "Esecuzione persa mentre l'app era offline.", "Cette exécution a été manquée pendant que l’application était hors ligne.", "Dieser Lauf wurde verpasst, während die App offline war.", "应用离线时错过了此次运行。", "應用程式離線時錯過了此次執行。"],
  "reason.unknown": ["Run status unavailable.", "Status da execução indisponível.", "Estado da execução indisponível.", "Estado de ejecución no disponible.", "Stato dell'esecuzione non disponibile.", "État d’exécution indisponible.", "Ausführungsstatus nicht verfügbar.", "运行状态不可用。", "執行狀態無法使用。"],
  "toast.failed": ["Scheduled prompt failed: {title}", "Falha no prompt agendado: {title}", "Falha no prompt agendado: {title}", "Error en el prompt programado: {title}", "Prompt programmato non riuscito: {title}", "Échec du prompt planifié : {title}", "Geplanter Prompt fehlgeschlagen: {title}", "计划提示失败：{title}", "排程提示失敗：{title}"],
  "toast.completed": ["Scheduled prompt completed: {title}", "Agendamento concluído: {title}", "Agendamento concluído: {title}", "Prompt programado completado: {title}", "Prompt programmato completato: {title}", "Prompt planifié terminé : {title}", "Geplanter Prompt abgeschlossen: {title}", "计划提示已完成：{title}", "排程提示已完成：{title}"],
  "toast.queued": ["Scheduled prompt queued: {title}", "Prompt agendado entrou na fila: {title}", "Prompt agendado entrou na fila: {title}", "Prompt programado en cola: {title}", "Prompt programmato in coda: {title}", "Prompt planifié mis en attente : {title}", "Geplanter Prompt eingereiht: {title}", "计划提示已排队：{title}", "排程提示已排隊：{title}"],
  "toast.genericFailure": ["Could not process scheduled prompt.", "Não foi possível processar o prompt agendado.", "Não foi possível processar o prompt agendado.", "No se pudo procesar el prompt programado.", "Impossibile elaborare il prompt programmato.", "Impossible de traiter le prompt planifié.", "Geplanter Prompt konnte nicht verarbeitet werden.", "无法处理计划提示。", "無法處理排程提示。"],
  "settings.description": ["Create prompts that run automatically on a schedule.", "Crie prompts executados automaticamente em um horário agendado.", "Crie prompts executados automaticamente num horário agendado.", "Crea prompts que se ejecuten automáticamente según una programación.", "Crea prompt eseguiti automaticamente secondo una pianificazione.", "Créez des prompts exécutés automatiquement selon un calendrier.", "Erstelle Prompts, die automatisch nach Zeitplan ausgeführt werden.", "创建按计划自动运行的提示。", "建立依排程自動執行的提示。"],
  "settings.body": ["Manage prompts scheduled for your chats.", "Gerencie prompts agendados para suas conversas.", "Gira os prompts agendados para as suas conversas.", "Gestiona los prompts programados para tus chats.", "Gestisci i prompt programmati per le tue chat.", "Gérez les prompts planifiés pour vos conversations.", "Verwalte geplante Prompts für deine Chats.", "管理聊天的计划提示。", "管理聊天的排程提示。"],
  "command.description": ["Open scheduled prompts.", "Abrir prompts agendados.", "Abrir prompts agendados.", "Abrir prompts programados.", "Apri i prompt programmati.", "Ouvrir les prompts planifiés.", "Geplante Prompts öffnen.", "打开计划提示。", "開啟排程提示。"],
  "command.slash": ["scheduled-prompts", "prompts-agendados", "prompts-agendados", "prompts-programados", "prompt-programmati", "prompts-planifies", "geplante-prompts", "计划提示", "排程提示"],
} as const

export const providerUsageKeys = Object.keys(providerUsageTranslations) as Array<keyof typeof providerUsageTranslations>
export const scheduledPromptKeys = Object.keys(scheduledPromptTranslations) as Array<keyof typeof scheduledPromptTranslations>
type ProviderUsageKey = keyof typeof providerUsageTranslations
type ScheduledPromptKey = keyof typeof scheduledPromptTranslations
type CatalogMessages = Messages & Record<ProviderUsageKey, string> & Record<ScheduledPromptKey, string>
const localeField = { en: "en", pt: "ptBR", "pt-BR": "ptBR", "pt-PT": "ptPT", es: "es", "es-ES": "es", "es-MX": "es", it: "it", "it-IT": "it", fr: "fr", "fr-FR": "fr", de: "de", "de-DE": "de", zh: "zhHans", "zh-CN": "zhHans", "zh-Hans": "zhHans", "zh-TW": "zhHant", "zh-Hant": "zhHant" } as const
const usageMessages = (locale: keyof typeof localeField): Record<ProviderUsageKey, string> => Object.fromEntries(providerUsageKeys.map((key) => [key, providerUsageTranslations[key][localeField[locale]]])) as Record<ProviderUsageKey, string>
const scheduleLocaleField = { en: 0, pt: 1, "pt-BR": 1, "pt-PT": 2, es: 3, "es-ES": 3, "es-MX": 3, it: 4, "it-IT": 4, fr: 5, "fr-FR": 5, de: 6, "de-DE": 6, zh: 7, "zh-CN": 7, "zh-Hans": 7, "zh-TW": 8, "zh-Hant": 8 } as const
const scheduleMessages = (locale: keyof typeof scheduleLocaleField): Record<ScheduledPromptKey, string> =>
  Object.fromEntries(scheduledPromptKeys.map((key) => [key, scheduledPromptTranslations[key][scheduleLocaleField[locale]]])) as Record<ScheduledPromptKey, string>
const withUsage = (base: Messages, locale: keyof typeof localeField): CatalogMessages =>
  ({ ...base, ...usageMessages(locale), ...scheduleMessages(locale) })
const englishCatalog = withUsage(english, "en")
const portugueseCatalog = withUsage(portuguese, "pt-BR")
const portuguesePortugalCatalog = withUsage(portuguesePortugal, "pt-PT")
const spanishCatalog = withUsage(spanish, "es")
const italianCatalog = withUsage(italian, "it")
const frenchCatalog = withUsage(french, "fr")
const germanCatalog = withUsage(german, "de")
const chineseSimplifiedCatalog = withUsage(chineseSimplified, "zh-CN")
const chineseTraditionalCatalog = withUsage(chineseTraditional, "zh-TW")

export const catalogs = {
  en: englishCatalog, pt: portugueseCatalog, "pt-BR": portugueseCatalog, "pt-PT": portuguesePortugalCatalog, es: spanishCatalog, "es-ES": spanishCatalog, "es-MX": spanishCatalog, it: italianCatalog, "it-IT": italianCatalog, fr: frenchCatalog, "fr-FR": frenchCatalog, de: germanCatalog, "de-DE": germanCatalog, zh: chineseSimplifiedCatalog, "zh-CN": chineseSimplifiedCatalog, "zh-Hans": chineseSimplifiedCatalog, "zh-TW": chineseTraditionalCatalog, "zh-Hant": chineseTraditionalCatalog,
} satisfies Readonly<Record<string, CatalogMessages>>

export type CatalogKey = keyof typeof english | ProviderUsageKey | ScheduledPromptKey

const catalogsByNormalizedLocale = Object.fromEntries(
  Object.entries(catalogs).map(([locale, messages]) => [locale.toLowerCase(), messages]),
) as Record<string, CatalogMessages>

export function translate(locale: string, key: CatalogKey): string {
  const normalizedLocale = locale.trim().replaceAll("_", "-").toLowerCase()
  const exact = catalogsByNormalizedLocale[normalizedLocale]
  if (exact) return exact[key]

  if (
    normalizedLocale.startsWith("zh-hant") ||
    normalizedLocale.startsWith("zh-tw") ||
    normalizedLocale.startsWith("zh-hk") ||
    normalizedLocale.startsWith("zh-mo")
  ) {
    return chineseTraditionalCatalog[key]
  }

  const language = normalizedLocale.split("-")[0]
  return catalogsByNormalizedLocale[language]?.[key] ?? englishCatalog[key]
}

export function translateText(
  locale: string,
  key: string,
  vars?: Record<string, string | number>,
): string {
  if (!Object.prototype.hasOwnProperty.call(englishCatalog, key)) return key

  let text = translate(locale, key as CatalogKey)
  for (const [name, value] of Object.entries(vars ?? {})) {
    text = text.replaceAll(`{${name}}`, String(value))
  }
  return text
}
