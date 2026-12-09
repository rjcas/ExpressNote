export type Locale = "es" | "en";

export interface Translations {
  appName: string;
  appStarting: string;
  startupErrorTitle: string;
  retry: string;
  common: {
    cancel: string;
    save: string;
    saving: string;
    delete: string;
    close: string;
    closeEsc: string;
    apply: string;
    clear: string;
    encrypting: string;
    decryptingImage: string;
  };
  lockScreen: {
    unlockSubtitle: string;
    setupSubtitle: string;
    masterPasswordLabel: string;
    masterPasswordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    minLengthError: string;
    mismatchError: string;
    derivingKey: string;
    unlockButton: string;
    createVaultButton: string;
    footerSecurity: string;
    languageLabel: string;
  };
  sidebar: {
    lockVaultTitle: string;
    allNotes: string;
    favorites: string;
    uncategorized: string;
    notebooks: string;
    newNotebookTitle: string;
    noNotebooks: string;
    tags: string;
    tagsHint: string;
    importExport: string;
    settings: string;
    help: string;
    helpTitle: string;
    about: string;
    aboutTitle: string;
  };
  noteList: {
    privateSearchTitle: string;
    newNoteBtn: string;
    newNoteTitle: string;
    searchPlaceholder: string;
    clearSearchTitle: string;
    filteringTag: (tag: string) => string;
    clearTagFilterTitle: string;
    secBanner: string;
    emptySearch: string;
    emptyView: string;
    untitled: string;
    emptyNoteExcerpt: string;
    addFavoriteTitle: string;
    removeFavoriteTitle: string;
    filterByTagTitle: (tag: string) => string;
    contextPin: string;
    contextUnpin: string;
    contextFavoriteAdd: string;
    contextFavoriteRemove: string;
    contextDelete: string;
  };
  editorPane: {
    emptyPromptPrefix: string;
    emptyPromptSuffix: string;
    emptyHint: (hashtag: string, sec: string) => string;
    showSidebars: string;
    focusMode: string;
    uncategorized: string;
    secHiddenBadge: string;
    toggleModeTitle: string;
    readModeBtn: string;
    editModeBtn: string;
    favoriteAdd: string;
    favoriteRemove: string;
    pinNote: string;
    unpinNote: string;
    exportPdfTitle: string;
    exportPdfBtn: string;
    exportPdfBusy: string;
    exportNotasTitle: string;
    deleteNoteTitle: string;
    titlePlaceholder: string;
    filterNotesWithTag: (tag: string) => string;
  };
  toolbar: {
    h1: string;
    h2: string;
    h3: string;
    bold: string;
    italic: string;
    underline: string;
    strike: string;
    quote: string;
    bulletList: string;
    orderedList: string;
    checklist: string;
    alignLeft: string;
    alignCenter: string;
    alignRight: string;
    codeBlock: string;
    link: string;
    linkInsertTitle: string;
    linkTextLabel: string;
    linkTextPlaceholder: string;
    linkUrlLabel: string;
    linkRemove: string;
    hr: string;
    table: string;
    tableTitle: string;
    tableRows: string;
    tableCols: string;
    tableInsertBtn: (rows: number, cols: number) => string;
    tableGridCellTitle: (rows: number, cols: number) => string;
    tableContextLabel: string;
    tableAddRow: string;
    tableAddRowTitle: string;
    tableAddCol: string;
    tableAddColTitle: string;
    tableDelRow: string;
    tableDelRowTitle: string;
    tableDelCol: string;
    tableDelColTitle: string;
    tableDelete: string;
    tableDeleteTitle: string;
    tableNavHint: string;
    insertImage: string;
    insertHashtag: string;
    placeholderMarkdown: string;
    placeholderRich: string;
    dropOverlayEncrypting: string;
    dropOverlayDrop: string;
    unsupportedImageMsg: string;
    imageSavedToast: (name: string) => string;
    imageInsertedOne: string;
    imageInsertedMany: (count: number) => string;
    previewEmpty: string;
    previewZoomTitle: string;
    previewZoomBadge: string;
    slashHeader: string;
    slashEmpty: (query: string) => string;
    slashItems: {
      h1Label: string;
      h1Hint: string;
      h2Label: string;
      h2Hint: string;
      h3Label: string;
      h3Hint: string;
      hrLabel: string;
      hrHint: string;
      tableLabel: string;
      tableHint: string;
      bulletLabel: string;
      bulletHint: string;
      todoLabel: string;
      todoHint: string;
      codeLabel: string;
      codeHint: string;
      quoteLabel: string;
      quoteHint: string;
    };
  };
  settings: {
    title: string;
    languageLabel: string;
    languageAuto: string;
    languageEs: string;
    languageEn: string;
    editorModeLabel: string;
    editorMarkdownTitle: string;
    editorMarkdownDesc: string;
    editorPlainTitle: string;
    editorPlainDesc: string;
    appearanceLabel: string;
    themeSystem: string;
    themeLight: string;
    themeDark: string;
    autoLockLabel: string;
    minuteOne: string;
    minutesMany: (m: number) => string;
    autoLockDisabled: string;
    savePrefsBtn: string;
    prefsUpdated: string;
    changePasswordTitle: string;
    currentPasswordPlaceholder: string;
    newPasswordPlaceholder: string;
    rekeyBtn: string;
    passwordMinError: string;
    passwordChangedMsg: string;
  };
  notebookModal: {
    editTitle: string;
    newTitle: string;
    nameLabel: string;
    namePlaceholder: string;
    nameRequiredError: string;
    colorLabel: string;
  };
  importExport: {
    title: string;
    tabEnex: string;
    tabExport: string;
    tabImport: string;
    enexDesc: string;
    enexDestNotebook: string;
    enexNoNotebook: string;
    enexBusy: string;
    enexSelectBtn: string;
    enexEmptyError: string;
    enexSuccess: (count: number) => string;
    exportDesc: string;
    exportScopeLabel: string;
    exportScopeAll: string;
    exportScopeNotebook: string;
    exportScopeNote: string;
    exportNotebookLabel: string;
    exportPasswordLabel: string;
    exportPasswordPlaceholder: string;
    exportBusy: string;
    exportBtn: string;
    exportPasswordError: string;
    exportSelectNotebookError: string;
    exportNoNoteError: string;
    exportSuccess: (count: number) => string;
    importDesc: string;
    importChooseBtn: string;
    importNoFile: string;
    importPasswordLabel: string;
    importPasswordPlaceholder: string;
    importBusy: string;
    importBtn: string;
    importSelectFileError: string;
    importEnterPasswordError: string;
    importSuccess: (imported: number, skipped: number) => string;
  };
  help: {
    title: string;
    subtitle: string;
    tabs: {
      writing: string;
      organization: string;
      security: string;
      backup: string;
    };
    writing: {
      modesTitle: string;
      modesDesc: string;
      shortcutsTitle: string;
      shortcuts: Array<{ keys: string; desc: string }>;
    };
    organization: {
      notebooksTitle: string;
      notebooksDesc: string;
      tagsTitle: string;
      tagsDesc: string;
    };
    security: {
      cryptoTitle: string;
      cryptoDesc: string;
      secTitle: string;
      secDesc: string;
    };
    backup: {
      notasTitle: string;
      notasDesc: string;
      pdfTitle: string;
      pdfDesc: string;
    };
  };
  about: {
    version: string;
    description: string;
    platformBadge: string;
    copyright: string;
  };
  confirm: {
    deleteNoteTitle: string;
    deleteNoteMessage: (title: string) => string;
    deleteNotebookTitle: string;
    deleteNotebookMessage: (name: string) => string;
  };
  toasts: {
    newNoteDefaultTitle: string;
    secHidden: string;
    favoriteAdded: string;
    favoriteRemoved: string;
    pdfExported: string;
    pdfError: (err: string) => string;
    noteDeleted: string;
    notebookDeleted: (name: string) => string;
  };
}

export const translations: Record<Locale, Translations> = {
  es: {
    appName: "ExpressNote",
    appStarting: "Iniciando ExpressNote…",
    startupErrorTitle: "No se pudo inicializar ExpressNote",
    retry: "Reintentar",
    common: {
      cancel: "Cancelar",
      save: "Guardar",
      saving: "Guardando…",
      delete: "Eliminar",
      close: "Cerrar",
      closeEsc: "Cerrar (Esc)",
      apply: "Aplicar",
      clear: "Limpiar",
      encrypting: "Cifrando…",
      decryptingImage: "Descifrando imagen…",
    },
    lockScreen: {
      unlockSubtitle: "Ingresa tu contraseña maestra para descifrar tus notas.",
      setupSubtitle:
        "Primer inicio: crea tu contraseña maestra para cifrar la bóveda local.",
      masterPasswordLabel: "Contraseña Maestra",
      masterPasswordPlaceholder: "Mínimo 6 caracteres",
      confirmPasswordLabel: "Confirmar Contraseña",
      confirmPasswordPlaceholder: "Repite la contraseña maestra",
      minLengthError: "La contraseña maestra debe tener al menos 6 caracteres.",
      mismatchError: "Las contraseñas no coinciden.",
      derivingKey: "Derivando clave Argon2id…",
      unlockButton: "Desbloquear Bóveda",
      createVaultButton: "Crear Bóveda Cifrada",
      footerSecurity:
        "Cifrado AES-256-GCM + Argon2id en memoria. La clave nunca se guarda en disco.",
      languageLabel: "Idioma",
    },
    sidebar: {
      lockVaultTitle: "Bloquear bóveda (Ctrl+L)",
      allNotes: "Todas las notas",
      favorites: "Favoritos",
      uncategorized: "Sin libreta",
      notebooks: "Libretas",
      newNotebookTitle: "Nueva libreta",
      noNotebooks: "Sin libretas aún",
      tags: "Etiquetas",
      tagsHint: "Escribe #etiqueta en tus notas",
      importExport: "Importar / Exportar",
      settings: "Configuración",
      help: "Ayuda",
      helpTitle: "Ayuda (F1)",
      about: "Acerca de",
      aboutTitle: "Acerca de ExpressNote",
    },
    noteList: {
      privateSearchTitle: "Búsqueda Privada (#sec)",
      newNoteBtn: "Nueva",
      newNoteTitle: "Nueva nota (Ctrl+N)",
      searchPlaceholder: "Buscar texto o #hashtag…",
      clearSearchTitle: "Limpiar búsqueda",
      filteringTag: (tag) => `Filtrando: ${tag}`,
      clearTagFilterTitle: "Quitar filtro de etiqueta",
      secBanner: "Modo #sec activo. Limpia la búsqueda para ocultarlas.",
      emptySearch: "No se encontraron notas con ese criterio.",
      emptyView: "No hay notas en esta vista todavía.",
      untitled: "Nota sin título",
      emptyNoteExcerpt: "Nota vacía…",
      addFavoriteTitle: "Marcar como Favorito",
      removeFavoriteTitle: "Quitar de Favoritos",
      filterByTagTitle: (tag) => `Filtrar por ${tag}`,
      contextPin: "Fijar nota",
      contextUnpin: "Desfijar nota",
      contextFavoriteAdd: "Agregar a Favoritos",
      contextFavoriteRemove: "Quitar de Favoritos",
      contextDelete: "Eliminar nota",
    },
    editorPane: {
      emptyPromptPrefix: "Selecciona una nota o crea una nueva con",
      emptyPromptSuffix: "",
      emptyHint: (hashtag, sec) =>
        `Usa ${hashtag} en el texto para organizar automáticamente o ${sec} para ocultar notas privadas.`,
      showSidebars: "Mostrar paneles laterales",
      focusMode: "Modo enfoque",
      uncategorized: "Sin libreta",
      secHiddenBadge: "Nota #sec oculta",
      toggleModeTitle: "Alternar Edición / Lectura (Ctrl+E)",
      readModeBtn: "Lectura",
      editModeBtn: "Editar",
      favoriteAdd: "Marcar como Favorito",
      favoriteRemove: "Quitar de Favoritos",
      pinNote: "Fijar nota",
      unpinNote: "Desfijar nota",
      exportPdfTitle: "Exportar a PDF",
      exportPdfBtn: "PDF",
      exportPdfBusy: "PDF…",
      exportNotasTitle: "Exportar esta nota (.notas)",
      deleteNoteTitle: "Eliminar nota",
      titlePlaceholder: "Título de la nota…",
      filterNotesWithTag: (tag) => `Filtrar notas con ${tag}`,
    },
    toolbar: {
      h1: "Título grande (H1)",
      h2: "Subtítulo (H2)",
      h3: "Subtítulo menor (H3)",
      bold: "Negrita (Ctrl+B)",
      italic: "Cursiva (Ctrl+I)",
      underline: "Subrayado (Ctrl+U)",
      strike: "Tachado",
      quote: "Cita",
      bulletList: "Lista con viñetas",
      orderedList: "Lista numerada",
      checklist: "Lista de tareas (Checklist)",
      alignLeft: "Alinear a la izquierda",
      alignCenter: "Centrar",
      alignRight: "Alinear a la derecha",
      codeBlock: "Bloque de código",
      link: "Vincular enlace",
      linkInsertTitle: "Insertar o editar enlace",
      linkTextLabel: "Texto visible",
      linkTextPlaceholder: "Ej. Ver documentación",
      linkUrlLabel: "URL de destino",
      linkRemove: "Quitar enlace",
      hr: "Línea separadora (---)",
      table: "Insertar tabla visual",
      tableTitle: "Insertar tabla",
      tableRows: "Filas",
      tableCols: "Columnas",
      tableInsertBtn: (rows, cols) => `Insertar tabla (${rows} × ${cols})`,
      tableGridCellTitle: (rows, cols) => `${rows} filas × ${cols} columnas`,
      tableContextLabel: "Tabla:",
      tableAddRow: "Fila",
      tableAddRowTitle: "Agregar fila debajo",
      tableAddCol: "+ Columna",
      tableAddColTitle: "Agregar columna a la derecha",
      tableDelRow: "Fila",
      tableDelRowTitle: "Eliminar fila actual",
      tableDelCol: "− Columna",
      tableDelColTitle: "Eliminar columna actual",
      tableDelete: "Eliminar tabla",
      tableDeleteTitle: "Eliminar tabla completa",
      tableNavHint: "Tab / Shift+Tab entre celdas",
      insertImage: "Insertar imagen cifrada",
      insertHashtag: "Insertar #etiqueta",
      placeholderMarkdown:
        "Escribe en Markdown… Usa / para comandos rápidos, #etiqueta o pega imágenes",
      placeholderRich:
        "Escribe de forma visual… Usa #etiqueta para organizar o inserta tablas e imágenes",
      dropOverlayEncrypting: "Cifrando imagen con AES-256-GCM…",
      dropOverlayDrop: "Suelta la imagen aquí para cifrarla e insertarla",
      unsupportedImageMsg:
        "Solo se admiten imágenes .png, .jpg, .jpeg, .webp o .gif.",
      imageSavedToast: (name) => `Imagen cifrada guardada (${name}).`,
      imageInsertedOne: "Imagen cifrada e insertada en la nota.",
      imageInsertedMany: (count) =>
        `${count} imágenes cifradas e insertadas en la nota.`,
      previewEmpty: "*Sin contenido todavía…*",
      previewZoomTitle: "Haz clic para ampliar",
      previewZoomBadge: "Ampliar",
      slashHeader: "Comandos rápidos",
      slashEmpty: (query) => `Sin coincidencias para /${query}`,
      slashItems: {
        h1Label: "Título H1",
        h1Hint: "# Encabezado grande",
        h2Label: "Subtítulo H2",
        h2Hint: "## Sección principal",
        h3Label: "Subtítulo H3",
        h3Hint: "### Subsección",
        hrLabel: "Barra separadora",
        hrHint: "--- Línea divisoria",
        tableLabel: "Tabla",
        tableHint: "Tabla Markdown de 2 columnas",
        bulletLabel: "Lista con viñetas",
        bulletHint: "- Elemento de lista",
        todoLabel: "Lista de tareas",
        todoHint: "- [ ] Casilla interactiva",
        codeLabel: "Bloque de código",
        codeHint: "``` Código monoespaciado",
        quoteLabel: "Cita",
        quoteHint: "> Texto citado",
      },
    },
    settings: {
      title: "Configuración y Seguridad",
      languageLabel: "Idioma / Language",
      languageAuto: "Automático (Sistema)",
      languageEs: "Español",
      languageEn: "English",
      editorModeLabel: "Modo de editor",
      editorMarkdownTitle: "Markdown",
      editorMarkdownDesc: "Barra, sintaxis y menú /",
      editorPlainTitle: "Bloc de notas visual",
      editorPlainDesc: "Formato visual y tablas",
      appearanceLabel: "Apariencia",
      themeSystem: "Sistema (Automático)",
      themeLight: "Modo Claro (Bear)",
      themeDark: "Modo Oscuro (Pizarra)",
      autoLockLabel: "Bloqueo automático por inactividad",
      minuteOne: "1 minuto",
      minutesMany: (m) => `${m} minutos`,
      autoLockDisabled: "Desactivado",
      savePrefsBtn: "Guardar preferencias",
      prefsUpdated: "Preferencias actualizadas.",
      changePasswordTitle: "Cambiar Contraseña Maestra",
      currentPasswordPlaceholder: "Contraseña actual",
      newPasswordPlaceholder: "Nueva contraseña (mín. 6 caracteres)",
      rekeyBtn: "Re-cifrar bóveda con nueva clave",
      passwordMinError:
        "La nueva contraseña debe tener al menos 6 caracteres.",
      passwordChangedMsg:
        "Contraseña maestra cambiada y base de datos re-cifrada.",
    },
    notebookModal: {
      editTitle: "Editar libreta",
      newTitle: "Nueva libreta",
      nameLabel: "Nombre",
      namePlaceholder: "Ej. Trabajo, Diario, Proyectos…",
      nameRequiredError: "El nombre de la libreta es obligatorio.",
      colorLabel: "Color identificador",
    },
    importExport: {
      title: "Importar y Exportar Datos",
      tabEnex: "Evernote .enex",
      tabExport: "Exportar .notas",
      tabImport: "Importar .notas",
      enexDesc:
        "Convierte archivos XML .enex de Evernote a Markdown limpio, preservando sus etiquetas como #hashtags.",
      enexDestNotebook: "Libreta de destino",
      enexNoNotebook: "Sin libreta",
      enexBusy: "Convirtiendo e importando…",
      enexSelectBtn: "Seleccionar archivo .enex",
      enexEmptyError: "El archivo .enex no contiene notas reconocibles.",
      enexSuccess: (count) =>
        `Importadas ${count} notas desde Evernote (.enex).`,
      exportDesc:
        "Genera un contenedor .notas cifrado con AES-256-GCM y clave derivada con Argon2id (incluye imágenes adjuntas).",
      exportScopeLabel: "Alcance de exportación",
      exportScopeAll: "Toda la base de datos (incluye #sec)",
      exportScopeNotebook: "Una libreta completa",
      exportScopeNote: "Solo la nota seleccionada",
      exportNotebookLabel: "Libreta",
      exportPasswordLabel: "Contraseña del archivo .notas",
      exportPasswordPlaceholder:
        "Usa tu contraseña maestra o una clave de exportación",
      exportBusy: "Cifrando archivo .notas…",
      exportBtn: "Exportar archivo .notas",
      exportPasswordError:
        "La contraseña de exportación debe tener al menos 4 caracteres.",
      exportSelectNotebookError: "Selecciona una libreta para exportar.",
      exportNoNoteError: "No hay ninguna nota seleccionada.",
      exportSuccess: (count) =>
        `Exportadas ${count} notas en formato cifrado .notas.`,
      importDesc:
        "Descifra, verifica la integridad SHA-256 / GCM y fusiona un archivo .notas evitando duplicados por UUID.",
      importChooseBtn: "Elegir .notas…",
      importNoFile: "Ningún archivo seleccionado",
      importPasswordLabel: "Contraseña de descifrado",
      importPasswordPlaceholder: "Contraseña con la que fue cifrado",
      importBusy: "Descifrando e importando…",
      importBtn: "Descifrar y fusionar",
      importSelectFileError: "Selecciona primero un archivo .notas.",
      importEnterPasswordError:
        "Ingresa la contraseña con la que se cifró el archivo.",
      importSuccess: (imported, skipped) =>
        `Importación .notas completada: ${imported} notas nuevas, ${skipped} duplicadas omitidas.`,
    },
    help: {
      title: "Centro de Ayuda — ExpressNote",
      subtitle:
        "Guía rápida de escritura, organización, privacidad y respaldos (Pulsa F1 en cualquier momento)",
      tabs: {
        writing: "Primeros pasos",
        organization: "Organización",
        security: "Seguridad #sec",
        backup: "Respaldos y PDF",
      },
      writing: {
        modesTitle: "Modos de edición (Markdown vs. Bloc de notas visual)",
        modesDesc:
          "En Configuración puedes elegir entre el Modo Markdown (con atajos de sintaxis y menú rápido al teclear /) o el Bloc de notas visual, que ofrece formato enriquecido directo (títulos, subrayado, alineación y tablas editables por celdas) guardando siempre Markdown estándar.",
        shortcutsTitle: "Atajos de teclado principales",
        shortcuts: [
          { keys: "Ctrl + N", desc: "Nueva nota" },
          { keys: "Ctrl + E", desc: "Alternar Edición / Lectura" },
          { keys: "Ctrl + B / I / U", desc: "Negrita / Cursiva / Subrayado" },
          { keys: "Ctrl + F", desc: "Enfocar barra de búsqueda" },
          { keys: "Ctrl + L", desc: "Bloquear bóveda al instante" },
          { keys: "/", desc: "Menú rápido de bloques (Markdown)" },
          { keys: "F1", desc: "Abrir esta ventana de Ayuda" },
          { keys: "Ctrl + V", desc: "Pegar imagen cifrada" },
        ],
      },
      organization: {
        notebooksTitle: "Libretas, notas fijadas (Pin) y Favoritos",
        notebooksDesc:
          "Agrupa tus notas en Libretas con colores desde el panel izquierdo, fija notas arriba del listado con el Pin y marca las importantes con la estrella de Favoritos para acceder al instante desde la sección Favoritos.",
        tagsTitle: "Etiquetas automáticas y filtrado por clic",
        tagsDesc:
          "Escribe #trabajo o subetiquetas como #proyectos/2026 en cualquier lugar de la nota. Al hacer clic en cualquier #hashtag (en la barra lateral, en una tarjeta o dentro del visor) se activará el filtro en la barra de búsqueda.",
      },
      security: {
        cryptoTitle: "Cifrado local AES-256-GCM + Argon2id",
        cryptoDesc:
          "Tu contraseña maestra nunca se guarda en disco. Al desbloquear se deriva la clave en memoria para descifrar notas, libretas, etiquetas e imágenes (.enc) al vuelo. Al bloquear o tras el tiempo de inactividad, la clave se borra de la RAM.",
        secTitle: "Regla especial de privacidad #sec",
        secDesc:
          "Toda nota que contenga #sec permanece oculta en Todas las notas, Favoritos, Libretas y el árbol lateral de etiquetas, junto con sus imágenes adjuntas. Solo aparece al buscar #sec explícitamente y vuelve a ocultarse al limpiar la búsqueda.",
      },
      backup: {
        notasTitle: "Paquetes cifrados .notas e importación Evernote (.enex)",
        notasDesc:
          "En Importar / Exportar puedes respaldar una nota, una libreta o toda la bóveda en un archivo .notas cifrado con AES-256-GCM (incluyendo todas las imágenes cifradas) y fusionarlo en otra PC evitando duplicados por UUID. También puedes importar archivos .enex.",
        pdfTitle: "Exportar notas a PDF",
        pdfDesc:
          "Pulsa PDF en la barra superior de la nota activa para generar un PDF con formato tipográfico limpio, alineaciones, subrayados, tablas e imágenes descifradas incrustadas.",
      },
    },
    about: {
      version: "v2.0.0",
      description:
        "Gestor de notas local-first rápido, elegante y privado, cifrado de extremo a extremo con AES-256-GCM y Argon2id, con soporte para edición Markdown o Bloc de notas visual, adjuntos cifrados, favoritos, exportación a PDF y respaldos .notas.",
      platformBadge: "Almacenamiento local cifrado",
      copyright:
        "Desarrollado por Sintetic Soft — Esp. Ricardo Castiñeira © 2026 Sintetic Soft. Todos los derechos reservados.",
    },
    confirm: {
      deleteNoteTitle: "Eliminar nota",
      deleteNoteMessage: (title) =>
        `¿Seguro que deseas eliminar "${title}"? Esta acción borrará también sus imágenes adjuntas huérfanas.`,
      deleteNotebookTitle: "Eliminar libreta",
      deleteNotebookMessage: (name) =>
        `¿Eliminar la libreta "${name}"? Sus notas se conservarán en "Sin libreta".`,
    },
    toasts: {
      newNoteDefaultTitle: "Nueva nota",
      secHidden:
        "Nota marcada con #sec y ocultada. Búscala con #sec para verla.",
      favoriteAdded: "Nota agregada a Favoritos.",
      favoriteRemoved: "Nota quitada de Favoritos.",
      pdfExported: "Nota exportada a PDF correctamente.",
      pdfError: (err) => `Error al exportar PDF: ${err}`,
      noteDeleted: "Nota eliminada.",
      notebookDeleted: (name) => `Libreta "${name}" eliminada.`,
    },
  },
  en: {
    appName: "ExpressNote",
    appStarting: "Starting ExpressNote…",
    startupErrorTitle: "Could not initialize ExpressNote",
    retry: "Retry",
    common: {
      cancel: "Cancel",
      save: "Save",
      saving: "Saving…",
      delete: "Delete",
      close: "Close",
      closeEsc: "Close (Esc)",
      apply: "Apply",
      clear: "Clear",
      encrypting: "Encrypting…",
      decryptingImage: "Decrypting image…",
    },
    lockScreen: {
      unlockSubtitle: "Enter your master password to decrypt your notes.",
      setupSubtitle:
        "First launch: create a master password to encrypt your local vault.",
      masterPasswordLabel: "Master Password",
      masterPasswordPlaceholder: "At least 6 characters",
      confirmPasswordLabel: "Confirm Password",
      confirmPasswordPlaceholder: "Repeat your master password",
      minLengthError: "Master password must be at least 6 characters.",
      mismatchError: "Passwords do not match.",
      derivingKey: "Deriving Argon2id key…",
      unlockButton: "Unlock Vault",
      createVaultButton: "Create Encrypted Vault",
      footerSecurity:
        "In-memory AES-256-GCM + Argon2id encryption. Your key is never written to disk.",
      languageLabel: "Language",
    },
    sidebar: {
      lockVaultTitle: "Lock vault (Ctrl+L)",
      allNotes: "All Notes",
      favorites: "Favorites",
      uncategorized: "Uncategorized",
      notebooks: "Notebooks",
      newNotebookTitle: "New notebook",
      noNotebooks: "No notebooks yet",
      tags: "Tags",
      tagsHint: "Type #tag inside your notes",
      importExport: "Import / Export",
      settings: "Settings",
      help: "Help",
      helpTitle: "Help (F1)",
      about: "About",
      aboutTitle: "About ExpressNote",
    },
    noteList: {
      privateSearchTitle: "Private Search (#sec)",
      newNoteBtn: "New",
      newNoteTitle: "New note (Ctrl+N)",
      searchPlaceholder: "Search text or #hashtag…",
      clearSearchTitle: "Clear search",
      filteringTag: (tag) => `Filtering: ${tag}`,
      clearTagFilterTitle: "Clear tag filter",
      secBanner: "#sec mode active. Clear search to hide secret notes again.",
      emptySearch: "No notes match your search criteria.",
      emptyView: "No notes in this view yet.",
      untitled: "Untitled note",
      emptyNoteExcerpt: "Empty note…",
      addFavoriteTitle: "Add to Favorites",
      removeFavoriteTitle: "Remove from Favorites",
      filterByTagTitle: (tag) => `Filter by ${tag}`,
      contextPin: "Pin note",
      contextUnpin: "Unpin note",
      contextFavoriteAdd: "Add to Favorites",
      contextFavoriteRemove: "Remove from Favorites",
      contextDelete: "Delete note",
    },
    editorPane: {
      emptyPromptPrefix: "Select a note or create a new one with",
      emptyPromptSuffix: "",
      emptyHint: (hashtag, sec) =>
        `Use ${hashtag} in your text to organize automatically, or ${sec} to hide private notes.`,
      showSidebars: "Show sidebars",
      focusMode: "Focus mode",
      uncategorized: "Uncategorized",
      secHiddenBadge: "Hidden #sec note",
      toggleModeTitle: "Toggle Edit / Read Mode (Ctrl+E)",
      readModeBtn: "Read",
      editModeBtn: "Edit",
      favoriteAdd: "Add to Favorites",
      favoriteRemove: "Remove from Favorites",
      pinNote: "Pin note",
      unpinNote: "Unpin note",
      exportPdfTitle: "Export to PDF",
      exportPdfBtn: "PDF",
      exportPdfBusy: "PDF…",
      exportNotasTitle: "Export this note (.notas)",
      deleteNoteTitle: "Delete note",
      titlePlaceholder: "Note title…",
      filterNotesWithTag: (tag) => `Filter notes with ${tag}`,
    },
    toolbar: {
      h1: "Heading 1",
      h2: "Heading 2",
      h3: "Heading 3",
      bold: "Bold (Ctrl+B)",
      italic: "Italic (Ctrl+I)",
      underline: "Underline (Ctrl+U)",
      strike: "Strikethrough",
      quote: "Blockquote",
      bulletList: "Bulleted list",
      orderedList: "Numbered list",
      checklist: "Task list (Checklist)",
      alignLeft: "Align left",
      alignCenter: "Align center",
      alignRight: "Align right",
      codeBlock: "Code block",
      link: "Insert link",
      linkInsertTitle: "Insert or edit link",
      linkTextLabel: "Display text",
      linkTextPlaceholder: "e.g. View documentation",
      linkUrlLabel: "Destination URL",
      linkRemove: "Remove link",
      hr: "Horizontal divider (---)",
      table: "Insert visual table",
      tableTitle: "Insert table",
      tableRows: "Rows",
      tableCols: "Columns",
      tableInsertBtn: (rows, cols) => `Insert table (${rows} × ${cols})`,
      tableGridCellTitle: (rows, cols) => `${rows} rows × ${cols} columns`,
      tableContextLabel: "Table:",
      tableAddRow: "Row",
      tableAddRowTitle: "Add row below",
      tableAddCol: "+ Column",
      tableAddColTitle: "Add column to the right",
      tableDelRow: "Row",
      tableDelRowTitle: "Delete current row",
      tableDelCol: "− Column",
      tableDelColTitle: "Delete current column",
      tableDelete: "Delete table",
      tableDeleteTitle: "Delete entire table",
      tableNavHint: "Tab / Shift+Tab between cells",
      insertImage: "Insert encrypted image",
      insertHashtag: "Insert #tag",
      placeholderMarkdown:
        "Write in Markdown… Type / for quick commands, #tag, or paste images",
      placeholderRich:
        "Write visually… Use #tag to organize or insert tables and images",
      dropOverlayEncrypting: "Encrypting image with AES-256-GCM…",
      dropOverlayDrop: "Drop image here to encrypt and insert",
      unsupportedImageMsg:
        "Only .png, .jpg, .jpeg, .webp, or .gif images are supported.",
      imageSavedToast: (name) => `Encrypted image saved (${name}).`,
      imageInsertedOne: "Encrypted image inserted into note.",
      imageInsertedMany: (count) =>
        `${count} encrypted images inserted into note.`,
      previewEmpty: "*No content yet…*",
      previewZoomTitle: "Click to zoom",
      previewZoomBadge: "Zoom",
      slashHeader: "Quick commands",
      slashEmpty: (query) => `No matches for /${query}`,
      slashItems: {
        h1Label: "Heading 1",
        h1Hint: "# Large heading",
        h2Label: "Heading 2",
        h2Hint: "## Main section",
        h3Label: "Heading 3",
        h3Hint: "### Subsection",
        hrLabel: "Divider line",
        hrHint: "--- Horizontal rule",
        tableLabel: "Table",
        tableHint: "2-column Markdown table",
        bulletLabel: "Bulleted list",
        bulletHint: "- List item",
        todoLabel: "Task list",
        todoHint: "- [ ] Interactive checkbox",
        codeLabel: "Code block",
        codeHint: "``` Monospace code",
        quoteLabel: "Blockquote",
        quoteHint: "> Quoted text",
      },
    },
    settings: {
      title: "Settings & Security",
      languageLabel: "Language / Idioma",
      languageAuto: "System Default (Auto)",
      languageEs: "Español",
      languageEn: "English",
      editorModeLabel: "Editor mode",
      editorMarkdownTitle: "Markdown",
      editorMarkdownDesc: "Toolbar, syntax & / menu",
      editorPlainTitle: "Visual Notepad",
      editorPlainDesc: "Rich formatting & tables",
      appearanceLabel: "Appearance",
      themeSystem: "System (Auto)",
      themeLight: "Light Mode (Bear)",
      themeDark: "Dark Mode (Slate)",
      autoLockLabel: "Auto-lock after inactivity",
      minuteOne: "1 minute",
      minutesMany: (m) => `${m} minutes`,
      autoLockDisabled: "Disabled",
      savePrefsBtn: "Save preferences",
      prefsUpdated: "Preferences saved.",
      changePasswordTitle: "Change Master Password",
      currentPasswordPlaceholder: "Current password",
      newPasswordPlaceholder: "New password (min. 6 characters)",
      rekeyBtn: "Re-encrypt vault with new password",
      passwordMinError: "New password must be at least 6 characters.",
      passwordChangedMsg:
        "Master password updated and database re-encrypted.",
    },
    notebookModal: {
      editTitle: "Edit notebook",
      newTitle: "New notebook",
      nameLabel: "Name",
      namePlaceholder: "e.g. Work, Journal, Projects…",
      nameRequiredError: "Notebook name is required.",
      colorLabel: "Accent color",
    },
    importExport: {
      title: "Import & Export Data",
      tabEnex: "Evernote .enex",
      tabExport: "Export .notas",
      tabImport: "Import .notas",
      enexDesc:
        "Convert Evernote .enex XML files into clean Markdown while preserving tags as #hashtags.",
      enexDestNotebook: "Destination notebook",
      enexNoNotebook: "Uncategorized",
      enexBusy: "Converting & importing…",
      enexSelectBtn: "Select .enex file",
      enexEmptyError: "The selected .enex file contains no recognizable notes.",
      enexSuccess: (count) =>
        `Imported ${count} notes from Evernote (.enex).`,
      exportDesc:
        "Create an encrypted .notas container using AES-256-GCM and Argon2id key derivation (includes attached images).",
      exportScopeLabel: "Export scope",
      exportScopeAll: "Entire database (includes #sec)",
      exportScopeNotebook: "Single notebook",
      exportScopeNote: "Selected note only",
      exportNotebookLabel: "Notebook",
      exportPasswordLabel: "Archive .notas password",
      exportPasswordPlaceholder:
        "Use your master password or a dedicated export password",
      exportBusy: "Encrypting .notas archive…",
      exportBtn: "Export .notas archive",
      exportPasswordError:
        "Export password must be at least 4 characters.",
      exportSelectNotebookError: "Select a notebook to export.",
      exportNoNoteError: "No note is currently selected.",
      exportSuccess: (count) =>
        `Exported ${count} notes in encrypted .notas format.`,
      importDesc:
        "Decrypt, verify SHA-256 / GCM integrity, and merge a .notas archive while skipping UUID duplicates.",
      importChooseBtn: "Choose .notas…",
      importNoFile: "No file selected",
      importPasswordLabel: "Decryption password",
      importPasswordPlaceholder: "Password used to encrypt the archive",
      importBusy: "Decrypting & importing…",
      importBtn: "Decrypt & merge",
      importSelectFileError: "Please choose a .notas file first.",
      importEnterPasswordError:
        "Enter the password used to encrypt this file.",
      importSuccess: (imported, skipped) =>
        `.notas import complete: ${imported} new notes, ${skipped} duplicates skipped.`,
    },
    help: {
      title: "Help Center — ExpressNote",
      subtitle:
        "Quick guide to writing, organization, privacy, and backups (Press F1 anytime)",
      tabs: {
        writing: "Getting Started",
        organization: "Organization",
        security: "Security #sec",
        backup: "Backups & PDF",
      },
      writing: {
        modesTitle: "Editor Modes (Markdown vs. Visual Notepad)",
        modesDesc:
          "In Settings you can switch between Markdown Mode (syntax toolbar and / quick command menu) and Visual Notepad, which offers direct rich formatting (headings, underline, alignment, and interactive cell-based tables) while always saving clean standard Markdown.",
        shortcutsTitle: "Keyboard shortcuts",
        shortcuts: [
          { keys: "Ctrl + N", desc: "New note" },
          { keys: "Ctrl + E", desc: "Toggle Edit / Read mode" },
          { keys: "Ctrl + B / I / U", desc: "Bold / Italic / Underline" },
          { keys: "Ctrl + F", desc: "Focus search bar" },
          { keys: "Ctrl + L", desc: "Lock vault immediately" },
          { keys: "/", desc: "Quick block menu (Markdown)" },
          { keys: "F1", desc: "Open this Help window" },
          { keys: "Ctrl + V", desc: "Paste encrypted image" },
        ],
      },
      organization: {
        notebooksTitle: "Notebooks, Pinned Notes & Favorites",
        notebooksDesc:
          "Organize notes into color-coded Notebooks from the left sidebar, pin key notes to the top of the list, and star important notes to access them instantly under Favorites.",
        tagsTitle: "Automatic #hashtags & click-to-filter",
        tagsDesc:
          "Type #work or nested tags like #projects/2026 anywhere in a note. Clicking any #hashtag in the sidebar, note card, or reader automatically filters the note list via the search bar.",
      },
      security: {
        cryptoTitle: "Local AES-256-GCM + Argon2id Encryption",
        cryptoDesc:
          "Your master password is never stored on disk. Unlocking derives the encryption key in memory to decrypt notes, notebooks, tags, and attached images (.enc) on the fly. Locking or auto-lock inactivity wipes the key from RAM.",
        secTitle: "#sec Privacy Rule",
        secDesc:
          "Any note containing #sec is automatically hidden from All Notes, Favorites, Notebooks, and the visible tag tree—along with its attached images. It only appears when you explicitly search for #sec, and hides again as soon as search is cleared.",
      },
      backup: {
        notasTitle: "Encrypted .notas Backups & Evernote (.enex) Import",
        notasDesc:
          "Under Import / Export you can back up a single note, notebook, or your entire vault into an AES-256-GCM encrypted .notas archive (including all referenced encrypted images) and merge it on another PC without UUID duplicates. You can also import Evernote .enex files.",
        pdfTitle: "Export Notes to PDF",
        pdfDesc:
          "Click PDF in the active note toolbar to export a formatted PDF document with clean typography, alignment, underlines, tables, and embedded decrypted images.",
      },
    },
    about: {
      version: "v2.0.0",
      description:
        "Fast, private, local-first desktop notes manager encrypted end-to-end with AES-256-GCM and Argon2id, featuring Markdown and Visual Notepad editing, encrypted image attachments, favorites, PDF export, and portable .notas backups.",
      platformBadge: "Encrypted local storage",
      copyright:
        "Developed by Sintetic Soft — Esp. Ricardo Castiñeira © 2026 Sintetic Soft. All rights reserved.",
    },
    confirm: {
      deleteNoteTitle: "Delete note",
      deleteNoteMessage: (title) =>
        `Are you sure you want to delete "${title}"? Any orphaned encrypted images in this note will also be removed.`,
      deleteNotebookTitle: "Delete notebook",
      deleteNotebookMessage: (name) =>
        `Delete notebook "${name}"? Its notes will remain safely under "Uncategorized".`,
    },
    toasts: {
      newNoteDefaultTitle: "New note",
      secHidden:
        "Note tagged with #sec and hidden. Search #sec to view it.",
      favoriteAdded: "Note added to Favorites.",
      favoriteRemoved: "Note removed from Favorites.",
      pdfExported: "Note exported to PDF.",
      pdfError: (err) => `Failed to export PDF: ${err}`,
      noteDeleted: "Note deleted.",
      notebookDeleted: (name) => `Notebook "${name}" deleted.`,
    },
  },
};
