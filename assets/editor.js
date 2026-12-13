/* LUBI's Karteikarten – .lub editor. */
(function () {
  'use strict';

  const KK = window.KK;
  const UI = window.UI;
  const $ = UI.$;
  const $$ = UI.$$;
  const escape = KK.escapeHtml;

  const EDITOR_I18N = {
    de: {
      pageTitle: "LUBI's .lub Editor",
      brand: "LUBI's .lub Editor",
      editorTagline: 'Ein Format. Viele Inhalte.',
      brandShort: 'LUBI .lub',
      editorBadge: '.lub Editor',
      editorBadgeShort: 'Editor',
      editorEyebrow: '.lub Editor',
      openFile: 'Datei öffnen',
      newDeck: 'Neues Paket',
      welcomeTitle: 'Die Datei, die nur du lesen kannst.',
      welcomeText: 'Öffne eine .lub-Datei, sieh dir den Inhalt an und bearbeite ihn. Aktuell unterstützt der Editor Karteikarten-Pakete; weitere Inhalte folgen.',
      openLub: '.lub öffnen',
      dropzoneTitle: 'Datei hier ablegen',
      editorDropText: 'oder klicken, um .lub oder .json auszuwählen',
      editorDropHint: 'Du kannst auch direkt ein neues Paket erstellen.',
      unsaved: 'Nicht exportiert',
      decksTitle: 'Pakete',
      decksWord: 'Pakete',
      cardsWord: 'Karten',
      exportAll: 'Alle exportieren',
      selectedDeck: 'Ausgewähltes Paket',
      exportDeck: 'Paket exportieren',
      deckName: 'Paketname',
      deckNamePlaceholder: 'z. B. Unit 1 – Alltag',
      frontLanguage: 'Frage',
      backLanguage: 'Antwort',
      description: 'Beschreibung',
      descriptionPlaceholder: 'Optional: Was steckt in diesem Paket?',
      cardsSection: 'Karten',
      addCard: 'Karte hinzufügen',
      deleteDeck: 'Paket löschen',
      exportJson: 'Als JSON exportieren',
      editorFooter: 'Der .lub-Editor öffnet und bearbeitet deine .lub-Dateien.',
      editorFormat: 'LUB0 / LUB1',
      passwordTitle: 'Passwortgeschützte Datei',
      passwordText: 'Diese .lub-Datei ist mit einem Passwort geschützt. Gib es ein, um die Karten zu sehen.',
      passwordLabel: 'Passwort',
      cancel: 'Abbrechen',
      unlock: 'Entsperren',
      exportEyebrow: 'Export',
      exportTitle: 'Paket exportieren',
      exportLubHint: 'Nur mit dem .lub-Editor lesbar. Ideal zum Weitergeben.',
      exportJsonHint: 'Offenes Format – lesbar und leicht weiterzuverarbeiten.',
      exportPasswordLabel: 'Passwort (optional)',
      exportPasswordPlaceholder: 'Leer lassen für den App-Schlüssel',
      exportPasswordHint: 'Mit Passwort brauchst du es auch im .lub-Editor. Ohne Passwort öffnet der Editor die Datei direkt.',
      download: 'Herunterladen',
      newDeckName: 'Neues Paket',
      deckDeleted: 'Paket gelöscht.',
      deckAdded: 'Neues Paket erstellt.',
      imported: '{decks} geöffnet.',
      exported: 'Datei heruntergeladen.',
      invalidJson: 'Das JSON ist ungültig. Prüfe Kommas, Anführungszeichen und Klammern.',
      noCards: 'Keine gültigen Karten gefunden. Jede Karte braucht „question“ und „answer“.',
      fileReadError: 'Die Datei konnte nicht gelesen werden.',
      notLub: 'Diese Datei ist keine gültige .lub-Datei.',
      wrongPassword: 'Falsches Passwort. Bitte versuche es erneut.',
      passwordRequired: 'Bitte gib das Passwort ein.',
      deleteDeckTitle: 'Paket löschen?',
      deleteDeckText: '„{name}“ und alle Karten werden aus dem Editor entfernt. Die Originaldatei bleibt erhalten.',
      deleteDeckConfirm: 'Entfernen',
      incompleteCards: 'Bitte fülle Frage und Antwort jeder Karte aus.',
      noCardsToExport: 'Dieses Paket enthält noch keine vollständigen Karten.',
      allDecksName: 'karteikasten-alle-pakete',
      selectedDeckExport: 'Wähle ein Format für „{name}“.',
      allExport: 'Alle Pakete exportieren',
      allExportText: 'Exportiere {decks} in einer Datei.',
      noDecks: 'Noch keine Pakete geöffnet.',
      deckExport: 'Paket exportieren',
      openError: 'Datei konnte nicht geöffnet werden.',
      cardsCountLabel: '{n} Karten',
      oneCardLabel: '1 Karte',
      decksCountLabel: '{n} Pakete',
      oneDeckLabel: '1 Paket',
      exportFailed: 'Export fehlgeschlagen.',
      editorEmptyCards: 'Noch keine Karten. Füge deine erste Karte hinzu.',
      frontPlaceholder: 'Frage …',
      backPlaceholder: 'Antwort …',
      deleteCard: 'Karte löschen'
    },
    en: {
      pageTitle: "LUBI's .lub Editor",
      brand: "LUBI's .lub Editor",
      editorTagline: 'One format. Many contents.',
      brandShort: 'LUBI .lub',
      editorBadge: '.lub editor',
      editorBadgeShort: 'Editor',
      editorEyebrow: '.lub editor',
      openFile: 'Open file',
      newDeck: 'New deck',
      welcomeTitle: 'The file only you can read.',
      welcomeText: 'Open a .lub file, view its contents and edit them. The editor currently supports flashcard decks; more content types are coming.',
      openLub: 'Open .lub',
      dropzoneTitle: 'Drop file here',
      editorDropText: 'or click to choose a .lub or .json file',
      editorDropHint: 'You can also create a new deck right away.',
      unsaved: 'Not exported',
      decksTitle: 'Decks',
      decksWord: 'decks',
      cardsWord: 'cards',
      exportAll: 'Export all',
      selectedDeck: 'Selected deck',
      exportDeck: 'Export deck',
      deckName: 'Deck name',
      deckNamePlaceholder: 'e.g. Unit 1 – Everyday life',
      frontLanguage: 'Question',
      backLanguage: 'Answer',
      description: 'Description',
      descriptionPlaceholder: 'Optional: What is this deck about?',
      cardsSection: 'Cards',
      addCard: 'Add card',
      deleteDeck: 'Delete deck',
      exportJson: 'Export as JSON',
      editorFooter: 'The .lub editor opens and edits your .lub files.',
      editorFormat: 'LUB0 / LUB1',
      passwordTitle: 'Password-protected file',
      passwordText: 'This .lub file is password protected. Enter the password to view the cards.',
      passwordLabel: 'Password',
      cancel: 'Cancel',
      unlock: 'Unlock',
      exportEyebrow: 'Export',
      exportTitle: 'Export deck',
      exportLubHint: 'Readable only in the .lub editor. Great for sharing.',
      exportJsonHint: 'Open format – readable and easy to process further.',
      exportPasswordLabel: 'Password (optional)',
      exportPasswordPlaceholder: 'Leave empty for the app key',
      exportPasswordHint: 'With a password, you need it in the .lub editor too. Without one, the editor opens the file directly.',
      download: 'Download',
      newDeckName: 'New deck',
      deckDeleted: 'Deck removed.',
      deckAdded: 'New deck created.',
      imported: '{decks} opened.',
      exported: 'File downloaded.',
      invalidJson: 'The JSON is invalid. Check commas, quotes and brackets.',
      noCards: 'No valid cards found. Every card needs “question” and “answer”.',
      fileReadError: 'The file could not be read.',
      notLub: 'This file is not a valid .lub file.',
      wrongPassword: 'Wrong password. Please try again.',
      passwordRequired: 'Please enter the password.',
      deleteDeckTitle: 'Delete deck?',
      deleteDeckText: '“{name}” and all its cards will be removed from the editor. The original file stays untouched.',
      deleteDeckConfirm: 'Remove',
      incompleteCards: 'Please fill in the question and answer of every card.',
      noCardsToExport: 'This deck does not contain any complete cards yet.',
      allDecksName: 'karteikasten-all-decks',
      selectedDeckExport: 'Choose a format for “{name}”.',
      allExport: 'Export all decks',
      allExportText: 'Export all {decks} in one file.',
      noDecks: 'No decks opened yet.',
      deckExport: 'Export deck',
      openError: 'File could not be opened.',
      cardsCountLabel: '{n} cards',
      oneCardLabel: '1 card',
      decksCountLabel: '{n} decks',
      oneDeckLabel: '1 deck',
      exportFailed: 'Export failed.',
      editorEmptyCards: 'No cards yet. Add your first card.',
      frontPlaceholder: 'Question …',
      backPlaceholder: 'Answer …',
      deleteCard: 'Delete card',
      langAuto: 'Automatic',
      uiLanguage: 'Interface language',
      languages: 'Languages'
    },
    zh: {
      pageTitle: "LUBI's .lub 编辑器",
      brand: "LUBI's .lub 编辑器",
      editorTagline: '一种格式。多种内容。',
      brandShort: 'LUBI .lub',
      editorBadge: '.lub 编辑器',
      editorBadgeShort: '编辑器',
      editorEyebrow: '.lub 编辑器',
      openFile: '打开文件',
      newDeck: '新建卡片组',
      welcomeTitle: '只有你能读的文件。',
      welcomeText: '打开 .lub 文件，查看并编辑内容。目前编辑器支持卡片组；更多内容类型即将推出。',
      openLub: '打开 .lub',
      dropzoneTitle: '把文件拖到这里',
      editorDropText: '或点击选择 .lub 或 .json',
      editorDropHint: '你也可以直接新建一个卡片组。',
      unsaved: '未导出',
      decksTitle: '卡片组',
      decksWord: '卡片组',
      cardsWord: '卡片',
      exportAll: '全部导出',
      selectedDeck: '已选卡片组',
      exportDeck: '导出卡片组',
      deckName: '卡片组名称',
      deckNamePlaceholder: '例如 第 1 单元 – 日常生活',
      frontLanguage: '问题',
      backLanguage: '答案',
      description: '描述',
      descriptionPlaceholder: '可选：这个卡片组包含什么？',
      cardsSection: '卡片',
      addCard: '添加卡片',
      deleteDeck: '删除卡片组',
      exportJson: '导出为 JSON',
      editorFooter: '.lub 编辑器可打开并编辑你的 .lub 文件。',
      editorFormat: 'LUB0 / LUB1',
      passwordTitle: '受密码保护的文件',
      passwordText: '这个 .lub 文件受密码保护。请输入密码以查看卡片。',
      passwordLabel: '密码',
      cancel: '取消',
      unlock: '解锁',
      exportEyebrow: '导出',
      exportTitle: '导出卡片组',
      exportLubHint: '只能由 .lub 编辑器读取。适合分享。',
      exportJsonHint: '开放格式 – 可读且便于继续处理。',
      exportPasswordLabel: '密码（可选）',
      exportPasswordPlaceholder: '留空则使用应用密钥',
      exportPasswordHint: '设置密码后，在 .lub 编辑器中也要输入。没有密码时编辑器会直接打开。',
      download: '下载',
      newDeckName: '新卡片组',
      deckDeleted: '卡片组已删除。',
      deckAdded: '已创建新卡片组。',
      imported: '已打开 {decks}。',
      exported: '文件已下载。',
      invalidJson: 'JSON 无效。请检查逗号、引号和括号。',
      noCards: '没有找到有效的卡片。每张卡片需要 “question” 和 “answer”。',
      fileReadError: '无法读取文件。',
      notLub: '这不是有效的 .lub 文件。',
      wrongPassword: '密码错误。请重试。',
      passwordRequired: '请输入密码。',
      deleteDeckTitle: '删除卡片组？',
      deleteDeckText: '“{name}”和所有卡片将从编辑器中移除。原文件保持不变。',
      deleteDeckConfirm: '移除',
      incompleteCards: '请填写每张卡片的问题和答案。',
      noCardsToExport: '这个卡片组还没有完整的卡片。',
      selectedDeckExport: '为“{name}”选择格式。',
      allExport: '导出所有卡片组',
      allExportText: '将所有 {decks} 导出到一个文件。',
      noDecks: '还没有打开卡片组。',
      deckExport: '导出卡片组',
      openError: '无法打开文件。',
      cardsCountLabel: '{n} 张卡片',
      oneCardLabel: '1 张卡片',
      decksCountLabel: '{n} 个卡片组',
      oneDeckLabel: '1 个卡片组',
      exportFailed: '导出失败。',
      editorEmptyCards: '还没有卡片。添加你的第一张卡片。',
      frontPlaceholder: '问题 …',
      backPlaceholder: '答案 …',
      deleteCard: '删除卡片',
      langAuto: '自动',
      uiLanguage: '界面语言'
    },
    es: {
      pageTitle: "Editor .lub de LUBI",
      brand: "Editor .lub de LUBI",
      editorTagline: 'Un formato. Muchos contenidos.',
      brandShort: 'LUBI .lub',
      editorBadge: 'editor .lub',
      editorBadgeShort: 'Editor',
      editorEyebrow: 'editor .lub',
      openFile: 'Abrir archivo',
      newDeck: 'Nuevo mazo',
      welcomeTitle: 'El archivo que solo tú puedes leer.',
      welcomeText: 'Abre un archivo .lub, mira su contenido y edítalo. Actualmente el editor admite mazos de tarjetas; pronto habrá más tipos de contenido.',
      openLub: 'Abrir .lub',
      dropzoneTitle: 'Suelta el archivo aquí',
      editorDropText: 'o haz clic para elegir un archivo .lub o .json',
      editorDropHint: 'También puedes crear un mazo nuevo ahora mismo.',
      unsaved: 'Sin exportar',
      decksTitle: 'Mazos',
      decksWord: 'mazos',
      cardsWord: 'tarjetas',
      exportAll: 'Exportar todo',
      selectedDeck: 'Mazo seleccionado',
      exportDeck: 'Exportar mazo',
      deckName: 'Nombre del mazo',
      deckNamePlaceholder: 'p. ej. Unidad 1 – Vida diaria',
      frontLanguage: 'Pregunta',
      backLanguage: 'Respuesta',
      description: 'Descripción',
      descriptionPlaceholder: 'Opcional: ¿de qué trata este mazo?',
      cardsSection: 'Tarjetas',
      addCard: 'Añadir tarjeta',
      deleteDeck: 'Eliminar mazo',
      exportJson: 'Exportar como JSON',
      editorFooter: 'El editor .lub abre y edita tus archivos .lub.',
      editorFormat: 'LUB0 / LUB1',
      passwordTitle: 'Archivo protegido con contraseña',
      passwordText: 'Este archivo .lub está protegido con contraseña. Introdúcela para ver las tarjetas.',
      passwordLabel: 'Contraseña',
      cancel: 'Cancelar',
      unlock: 'Desbloquear',
      exportEyebrow: 'Exportar',
      exportTitle: 'Exportar mazo',
      exportLubHint: 'Solo se puede leer en el editor .lub. Ideal para compartir.',
      exportJsonHint: 'Formato abierto: legible y fácil de seguir procesando.',
      exportPasswordLabel: 'Contraseña (opcional)',
      exportPasswordPlaceholder: 'Déjalo vacío para usar la clave de la app',
      exportPasswordHint: 'Con contraseña, también la necesitarás en el editor .lub. Sin contraseña, el editor abre el archivo directamente.',
      download: 'Descargar',
      newDeckName: 'Nuevo mazo',
      deckDeleted: 'Mazo eliminado.',
      deckAdded: 'Nuevo mazo creado.',
      imported: '{decks} abiertos.',
      exported: 'Archivo descargado.',
      invalidJson: 'El JSON no es válido. Revisa comas, comillas y corchetes.',
      noCards: 'No se encontraron tarjetas válidas. Cada tarjeta necesita “question” y “answer”.',
      fileReadError: 'No se pudo leer el archivo.',
      notLub: 'Este archivo no es un .lub válido.',
      wrongPassword: 'Contraseña incorrecta. Inténtalo de nuevo.',
      passwordRequired: 'Introduce la contraseña.',
      deleteDeckTitle: '¿Eliminar mazo?',
      deleteDeckText: '“{name}” y todas sus tarjetas se quitarán del editor. El archivo original no cambia.',
      deleteDeckConfirm: 'Quitar',
      incompleteCards: 'Rellena la pregunta y la respuesta de cada tarjeta.',
      noCardsToExport: 'Este mazo aún no tiene tarjetas completas.',
      allDecksName: 'lubi-todos-los-mazos',
      selectedDeckExport: 'Elige un formato para “{name}”.',
      allExport: 'Exportar todos los mazos',
      allExportText: 'Exporta los {decks} en un solo archivo.',
      noDecks: 'Aún no hay mazos abiertos.',
      deckExport: 'Exportar mazo',
      openError: 'No se pudo abrir el archivo.',
      cardsCountLabel: '{n} tarjetas',
      oneCardLabel: '1 tarjeta',
      decksCountLabel: '{n} mazos',
      oneDeckLabel: '1 mazo',
      exportFailed: 'Error al exportar.',
      editorEmptyCards: 'Aún no hay tarjetas. Añade tu primera tarjeta.',
      frontPlaceholder: 'Pregunta …',
      backPlaceholder: 'Respuesta …',
      deleteCard: 'Eliminar tarjeta',
      langAuto: 'Automático',
      uiLanguage: 'Idioma de la interfaz',
      languages: 'Idiomas'
    },
    fr: {
      pageTitle: "Éditeur .lub de LUBI",
      brand: "Éditeur .lub de LUBI",
      editorTagline: 'Un format. Plusieurs contenus.',
      brandShort: 'LUBI .lub',
      editorBadge: 'éditeur .lub',
      editorBadgeShort: 'Éditeur',
      editorEyebrow: 'éditeur .lub',
      openFile: 'Ouvrir un fichier',
      newDeck: 'Nouveau paquet',
      welcomeTitle: 'Le fichier que toi seul peux lire.',
      welcomeText: 'Ouvre un fichier .lub, consulte son contenu et modifie-le. L’éditeur prend actuellement en charge les paquets de cartes ; d’autres types de contenu arrivent bientôt.',
      openLub: 'Ouvrir .lub',
      dropzoneTitle: 'Dépose le fichier ici',
      editorDropText: 'ou clique pour choisir un fichier .lub ou .json',
      editorDropHint: 'Tu peux aussi créer un nouveau paquet tout de suite.',
      unsaved: 'Non exporté',
      decksTitle: 'Paquets',
      decksWord: 'paquets',
      cardsWord: 'cartes',
      exportAll: 'Tout exporter',
      selectedDeck: 'Paquet sélectionné',
      exportDeck: 'Exporter le paquet',
      deckName: 'Nom du paquet',
      deckNamePlaceholder: 'p. ex. Unité 1 – Vie quotidienne',
      frontLanguage: 'Question',
      backLanguage: 'Réponse',
      description: 'Description',
      descriptionPlaceholder: 'Facultatif : de quoi parle ce paquet ?',
      cardsSection: 'Cartes',
      addCard: 'Ajouter une carte',
      deleteDeck: 'Supprimer le paquet',
      exportJson: 'Exporter en JSON',
      editorFooter: 'L’éditeur .lub ouvre et modifie tes fichiers .lub.',
      editorFormat: 'LUB0 / LUB1',
      passwordTitle: 'Fichier protégé par mot de passe',
      passwordText: 'Ce fichier .lub est protégé par un mot de passe. Saisis-le pour voir les cartes.',
      passwordLabel: 'Mot de passe',
      cancel: 'Annuler',
      unlock: 'Déverrouiller',
      exportEyebrow: 'Exporter',
      exportTitle: 'Exporter le paquet',
      exportLubHint: 'Lisible uniquement dans l’éditeur .lub. Idéal pour partager.',
      exportJsonHint: 'Format ouvert – lisible et facile à retraiter.',
      exportPasswordLabel: 'Mot de passe (facultatif)',
      exportPasswordPlaceholder: 'Laisser vide pour la clé de l’app',
      exportPasswordHint: 'Avec un mot de passe, il faudra aussi le saisir dans l’éditeur .lub. Sans mot de passe, l’éditeur ouvre le fichier directement.',
      download: 'Télécharger',
      newDeckName: 'Nouveau paquet',
      deckDeleted: 'Paquet supprimé.',
      deckAdded: 'Nouveau paquet créé.',
      imported: '{decks} ouverts.',
      exported: 'Fichier téléchargé.',
      invalidJson: 'Le JSON est invalide. Vérifie les virgules, les guillemets et les parenthèses.',
      noCards: 'Aucune carte valide trouvée. Chaque carte a besoin de « question » et « answer ».',
      fileReadError: 'Le fichier n’a pas pu être lu.',
      notLub: 'Ce fichier n’est pas un fichier .lub valide.',
      wrongPassword: 'Mot de passe incorrect. Réessaie.',
      passwordRequired: 'Saisis le mot de passe.',
      deleteDeckTitle: 'Supprimer le paquet ?',
      deleteDeckText: '« {name} » et toutes ses cartes seront retirés de l’éditeur. Le fichier d’origine reste intact.',
      deleteDeckConfirm: 'Retirer',
      incompleteCards: 'Remplis la question et la réponse de chaque carte.',
      noCardsToExport: 'Ce paquet ne contient pas encore de cartes complètes.',
      allDecksName: 'lubi-tous-les-paquets',
      selectedDeckExport: 'Choisis un format pour « {name} ».',
      allExport: 'Exporter tous les paquets',
      allExportText: 'Exporte les {decks} dans un seul fichier.',
      noDecks: 'Aucun paquet ouvert pour le moment.',
      deckExport: 'Exporter le paquet',
      openError: 'Le fichier n’a pas pu être ouvert.',
      cardsCountLabel: '{n} cartes',
      oneCardLabel: '1 carte',
      decksCountLabel: '{n} paquets',
      oneDeckLabel: '1 paquet',
      exportFailed: 'Échec de l’export.',
      editorEmptyCards: 'Pas encore de cartes. Ajoute ta première carte.',
      frontPlaceholder: 'Question …',
      backPlaceholder: 'Réponse …',
      deleteCard: 'Supprimer la carte',
      langAuto: 'Automatique',
      uiLanguage: 'Langue de l’interface',
      languages: 'Langues'
    },
    it: {
      pageTitle: "Editor .lub di LUBI",
      brand: "Editor .lub di LUBI",
      editorTagline: 'Un formato. Tanti contenuti.',
      brandShort: 'LUBI .lub',
      editorBadge: 'editor .lub',
      editorBadgeShort: 'Editor',
      editorEyebrow: 'editor .lub',
      openFile: 'Apri file',
      newDeck: 'Nuovo mazzo',
      welcomeTitle: 'Il file che solo tu puoi leggere.',
      welcomeText: 'Apri un file .lub, guarda il contenuto e modificalo. Al momento l’editor supporta mazzi di schede; presto arriveranno altri tipi di contenuto.',
      openLub: 'Apri .lub',
      dropzoneTitle: 'Trascina il file qui',
      editorDropText: 'oppure clicca per scegliere un file .lub o .json',
      editorDropHint: 'Puoi anche creare subito un nuovo mazzo.',
      unsaved: 'Non esportato',
      decksTitle: 'Mazzi',
      decksWord: 'mazzi',
      cardsWord: 'schede',
      exportAll: 'Esporta tutto',
      selectedDeck: 'Mazzo selezionato',
      exportDeck: 'Esporta mazzo',
      deckName: 'Nome del mazzo',
      deckNamePlaceholder: 'es. Unità 1 – Vita quotidiana',
      frontLanguage: 'Domanda',
      backLanguage: 'Risposta',
      description: 'Descrizione',
      descriptionPlaceholder: 'Facoltativo: di cosa parla questo mazzo?',
      cardsSection: 'Schede',
      addCard: 'Aggiungi scheda',
      deleteDeck: 'Elimina mazzo',
      exportJson: 'Esporta come JSON',
      editorFooter: 'L’editor .lub apre e modifica i tuoi file .lub.',
      editorFormat: 'LUB0 / LUB1',
      passwordTitle: 'File protetto da password',
      passwordText: 'Questo file .lub è protetto da password. Inseriscila per vedere le schede.',
      passwordLabel: 'Password',
      cancel: 'Annulla',
      unlock: 'Sblocca',
      exportEyebrow: 'Esporta',
      exportTitle: 'Esporta mazzo',
      exportLubHint: 'Leggibile solo nell’editor .lub. Ideale per condividere.',
      exportJsonHint: 'Formato aperto: leggibile e facile da rielaborare.',
      exportPasswordLabel: 'Password (facoltativa)',
      exportPasswordPlaceholder: 'Lascia vuoto per la chiave dell’app',
      exportPasswordHint: 'Con una password, servirà anche nell’editor .lub. Senza password, l’editor apre il file direttamente.',
      download: 'Scarica',
      newDeckName: 'Nuovo mazzo',
      deckDeleted: 'Mazzo eliminato.',
      deckAdded: 'Nuovo mazzo creato.',
      imported: '{decks} aperti.',
      exported: 'File scaricato.',
      invalidJson: 'Il JSON non è valido. Controlla virgole, virgolette e parentesi.',
      noCards: 'Nessuna scheda valida trovata. Ogni scheda richiede “question” e “answer”.',
      fileReadError: 'Impossibile leggere il file.',
      notLub: 'Questo file non è un .lub valido.',
      wrongPassword: 'Password errata. Riprova.',
      passwordRequired: 'Inserisci la password.',
      deleteDeckTitle: 'Eliminare il mazzo?',
      deleteDeckText: '“{name}” e tutte le sue schede verranno rimossi dall’editor. Il file originale resta invariato.',
      deleteDeckConfirm: 'Rimuovi',
      incompleteCards: 'Compila domanda e risposta di ogni scheda.',
      noCardsToExport: 'Questo mazzo non contiene ancora schede complete.',
      allDecksName: 'lubi-tutti-i-mazzi',
      selectedDeckExport: 'Scegli un formato per “{name}”.',
      allExport: 'Esporta tutti i mazzi',
      allExportText: 'Esporta i {decks} in un unico file.',
      noDecks: 'Nessun mazzo aperto.',
      deckExport: 'Esporta mazzo',
      openError: 'Impossibile aprire il file.',
      cardsCountLabel: '{n} schede',
      oneCardLabel: '1 scheda',
      decksCountLabel: '{n} mazzi',
      oneDeckLabel: '1 mazzo',
      exportFailed: 'Esportazione non riuscita.',
      editorEmptyCards: 'Ancora nessuna scheda. Aggiungi la prima.',
      frontPlaceholder: 'Domanda …',
      backPlaceholder: 'Risposta …',
      deleteCard: 'Elimina scheda',
      langAuto: 'Automatico',
      uiLanguage: 'Lingua dell’interfaccia',
      languages: 'Lingue'
    },
    tr: {
      pageTitle: "LUBI .lub Düzenleyici",
      brand: "LUBI .lub Düzenleyici",
      editorTagline: 'Tek format. Birçok içerik.',
      brandShort: 'LUBI .lub',
      editorBadge: '.lub düzenleyici',
      editorBadgeShort: 'Düzenleyici',
      editorEyebrow: '.lub düzenleyici',
      openFile: 'Dosya aç',
      newDeck: 'Yeni deste',
      welcomeTitle: 'Yalnızca senin okuyabileceğin dosya.',
      welcomeText: 'Bir .lub dosyası aç, içeriğini gör ve düzenle. Düzenleyici şu anda kart destelerini destekliyor; daha fazla içerik türü yakında.',
      openLub: '.lub aç',
      dropzoneTitle: 'Dosyayı buraya bırak',
      editorDropText: 'veya .lub / .json seçmek için tıkla',
      editorDropHint: 'Hemen yeni bir deste de oluşturabilirsin.',
      unsaved: 'Dışa aktarılmadı',
      decksTitle: 'Desteler',
      decksWord: 'deste',
      cardsWord: 'kart',
      exportAll: 'Tümünü dışa aktar',
      selectedDeck: 'Seçili deste',
      exportDeck: 'Desteyi dışa aktar',
      deckName: 'Deste adı',
      deckNamePlaceholder: 'örn. Ünite 1 – Günlük yaşam',
      frontLanguage: 'Soru',
      backLanguage: 'Cevap',
      description: 'Açıklama',
      descriptionPlaceholder: 'İsteğe bağlı: Bu deste ne hakkında?',
      cardsSection: 'Kartlar',
      addCard: 'Kart ekle',
      deleteDeck: 'Desteyi sil',
      exportJson: 'JSON olarak dışa aktar',
      editorFooter: '.lub düzenleyici .lub dosyalarını açar ve düzenler.',
      editorFormat: 'LUB0 / LUB1',
      passwordTitle: 'Parola korumalı dosya',
      passwordText: 'Bu .lub dosyası parola ile korunuyor. Kartları görmek için parolayı gir.',
      passwordLabel: 'Parola',
      cancel: 'İptal',
      unlock: 'Kilidi aç',
      exportEyebrow: 'Dışa aktar',
      exportTitle: 'Desteyi dışa aktar',
      exportLubHint: 'Yalnızca .lub düzenleyicide okunur. Paylaşmak için ideal.',
      exportJsonHint: 'Açık format – okunabilir ve işlenmesi kolay.',
      exportPasswordLabel: 'Parola (isteğe bağlı)',
      exportPasswordPlaceholder: 'Uygulama anahtarı için boş bırak',
      exportPasswordHint: 'Parola belirlersen .lub düzenleyicide de gerekir. Parola yoksa düzenleyici dosyayı doğrudan açar.',
      download: 'İndir',
      newDeckName: 'Yeni deste',
      deckDeleted: 'Deste silindi.',
      deckAdded: 'Yeni deste oluşturuldu.',
      imported: '{decks} açıldı.',
      exported: 'Dosya indirildi.',
      invalidJson: 'JSON geçersiz. Virgülleri, tırnakları ve parantezleri kontrol et.',
      noCards: 'Geçerli kart bulunamadı. Her kart için “question” ve “answer” gerekir.',
      fileReadError: 'Dosya okunamadı.',
      notLub: 'Bu dosya geçerli bir .lub dosyası değil.',
      wrongPassword: 'Parola yanlış. Lütfen tekrar dene.',
      passwordRequired: 'Lütfen parolayı gir.',
      deleteDeckTitle: 'Deste silinsin mi?',
      deleteDeckText: '“{name}” ve tüm kartları düzenleyiciden kaldırılacak. Orijinal dosya değişmez.',
      deleteDeckConfirm: 'Kaldır',
      incompleteCards: 'Lütfen her kartın sorusunu ve cevabını doldur.',
      noCardsToExport: 'Bu destede henüz tam kart yok.',
      allDecksName: 'lubi-tum-desteler',
      selectedDeckExport: '“{name}” için bir format seç.',
      allExport: 'Tüm desteleri dışa aktar',
      allExportText: 'Tüm {decks} tek dosyada dışa aktar.',
      noDecks: 'Henüz açılmış deste yok.',
      deckExport: 'Desteyi dışa aktar',
      openError: 'Dosya açılamadı.',
      cardsCountLabel: '{n} kart',
      oneCardLabel: '1 kart',
      decksCountLabel: '{n} deste',
      oneDeckLabel: '1 deste',
      exportFailed: 'Dışa aktarma başarısız.',
      editorEmptyCards: 'Henüz kart yok. İlk kartını ekle.',
      frontPlaceholder: 'Soru …',
      backPlaceholder: 'Cevap …',
      deleteCard: 'Kartı sil',
      langAuto: 'Otomatik',
      uiLanguage: 'Arayüz dili',
      languages: 'Diller'
    }
  };

  let locale = KK.detectUiLocale();
  let decks = [];
  let selectedId = null;
  let exportMode = 'selected';
  let pendingBuffer = null;
  let pendingName = '';
  let els = {};

  function t(key, vars) {
    const table = (window.LUBI_I18N && window.LUBI_I18N[locale]) || {};
    if (locale === 'de' && !EDITOR_I18N.de) EDITOR_I18N.de = {};
    const own = EDITOR_I18N[locale] || {};
    let text = own[key] != null ? own[key]
      : table[key] != null ? table[key]
      : EDITOR_I18N.en && EDITOR_I18N.en[key] != null ? EDITOR_I18N.en[key]
      : EDITOR_I18N.de && EDITOR_I18N.de[key] != null ? EDITOR_I18N.de[key] : key;
    if (vars) {
      text = text.replace(/\{(\w+)\}/g, function (_, name) {
        return vars[name] != null ? String(vars[name]) : '';
      });
    }
    return text;
  }

  function cardsLabel(n) {
    return Number(n) === 1 ? t('oneCardLabel') : t('cardsCountLabel', { n: n });
  }

  function decksLabel(n) {
    return Number(n) === 1 ? t('oneDeckLabel') : t('decksCountLabel', { n: n });
  }

  function loadLocale() {
    try {
      const raw = localStorage.getItem('lubi.flashcards.v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        const want = parsed.localeChoice === 'auto' ? '' : parsed.localeChoice;
        if (want) return KK.normalizeUiLocale(want) || KK.detectUiLocale();
        return KK.normalizeUiLocale(parsed.locale) || KK.detectUiLocale();
      }
    } catch (_) {}
    return KK.normalizeUiLocale(localStorage.getItem('lubi.editor.locale')) || KK.detectUiLocale();
  }

  function saveLocale() {
    localStorage.setItem('lubi.editor.locale', locale);
    try {
      const raw = localStorage.getItem('lubi.flashcards.v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        parsed.locale = locale;
        localStorage.setItem('lubi.flashcards.v1', JSON.stringify(parsed));
      }
    } catch (_) {}
  }

  function cacheElements() {
    els = {
      welcome: $('#editorWelcome'),
      workspace: $('#editorWorkspace'),
      deckList: $('#deckList'),
      deckCount: $('#editorDeckMeta'),
      totalCards: $('#editorCardsMeta'),
      workspaceTitle: $('#workspaceTitle'),
      dirtyBadge: $('#dirtyBadge'),
      selectedDeckTitle: $('#selectedDeckTitle'),
      name: $('#deckNameInput'),
      description: $('#deckDescription'),
      cardList: $('#cardEditorList'),
      deleteDeck: $('#deleteDeckBtn'),
      exportDeck: $('#exportDeckBtn'),
      exportJson: $('#exportJsonBtn'),
      exportAll: $('#exportAllBtn'),
      exportSelected: $('#exportSelectedBtn'),
      addCard: $('#addCardBtn'),
      workspaceOpenFile: $('#workspaceOpenFileBtn'),
      fileInput: $('#fileInput'),
      welcomeFileInput: $('#welcomeFileInput'),
      welcomeDropzone: $('#welcomeDropzone'),
      passwordModal: $('#passwordModal'),
      openPassword: $('#openPasswordInput'),
      openPasswordError: $('#openPasswordError'),
      unlockFile: $('#unlockFileBtn'),
      exportModal: $('#exportModal'),
      exportDescription: $('#exportDescription'),
      exportPassword: $('#exportPassword'),
      exportPasswordWrap: $('#exportPasswordWrap'),
      downloadExport: $('#downloadExportBtn')
    };
  }

  function init() {
    UI.init();
    locale = loadLocale();
    cacheElements();
    bindEvents();
    applyTranslations();
    renderAll();
  }

  function applyTranslations() {
    document.documentElement.lang = KK.bcp47(locale);
    document.title = t('pageTitle');
    updateLanguageSelect();
    updateThemeButton();
    $$('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-placeholder]').forEach(function (el) { el.placeholder = t(el.getAttribute('data-i18n-placeholder')); });
    const narrow = typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 820px)').matches;
    $$('[data-i18n="brand"]').forEach(function (el) {
      el.textContent = narrow ? t('brandShort') : t('brand');
    });
    renderAll();
  }

  const EDITOR_THEME_ORDER = ['auto', 'light', 'dark'];

  function editorThemeChoice() {
    try {
      const stored = localStorage.getItem('lubi.theme');
      return EDITOR_THEME_ORDER.indexOf(stored) >= 0 ? stored : 'light';
    } catch (_) {
      return 'light';
    }
  }

  function updateThemeButton() {
    const wrap = $('#themeSwitch');
    if (!wrap) return;
    const choice = editorThemeChoice();
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    wrap.setAttribute('data-choice', choice);
    const labels = {
      auto: t('themeAutoShort') + ' (' + t(dark ? 'themeDarkShort' : 'themeLightShort') + ')',
      light: t('themeLightShort'),
      dark: t('themeDarkShort')
    };
    $$('[data-theme-value]', wrap).forEach(function (btn) {
      const value = btn.getAttribute('data-theme-value');
      const label = labels[value] || value;
      btn.setAttribute('aria-checked', value === choice ? 'true' : 'false');
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    });
  }

  function updateLanguageSelect() {
    const select = $('#uiLangSelect');
    if (!select) return;
    select.innerHTML = '<option value=""></option>' +
      KK.UI_LANGUAGES.map(function (lang) {
        return '<option value="' + lang.code + '">' + lang.label + '</option>';
      }).join('');
    select.value = locale;
    if (!select.value) select.value = 'de';
    select.title = t('uiLanguage');
  }

  function bindEvents() {
    const themeSwitch = $('#themeSwitch');
    if (themeSwitch) {
      themeSwitch.addEventListener('click', function (event) {
        const btn = event.target.closest('[data-theme-value]');
        if (!btn) return;
        const next = btn.getAttribute('data-theme-value');
        if (EDITOR_THEME_ORDER.indexOf(next) < 0) return;
        const dark = next === 'dark' ||
          (next === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
        document.documentElement.setAttribute('data-theme-choice', next);
        try { localStorage.setItem('lubi.theme', next); } catch (_) {}
        updateThemeButton();
      });
      updateThemeButton();
    }
    const langSelect = $('#uiLangSelect');
    if (langSelect) {
      langSelect.addEventListener('change', function () {
        locale = KK.normalizeUiLocale(langSelect.value) || 'de';
        saveLocale();
        applyTranslations();
      });
    }
    applyEditorEvents();
  }

  function applyEditorEvents() {
    $('#openFileBtn').addEventListener('click', openFilePicker);
    $('#welcomeOpenBtn').addEventListener('click', openFilePicker);
    $('#sideOpenFileBtn').addEventListener('click', openFilePicker);
    els.workspaceOpenFile.addEventListener('click', openFilePicker);
    $('#newDeckBtn').addEventListener('click', createNewDeck);
    $('#welcomeNewBtn').addEventListener('click', createNewDeck);
    $('#sideAddDeckBtn').addEventListener('click', createNewDeck);
    els.addCard.addEventListener('click', addCard);
    els.deleteDeck.addEventListener('click', deleteSelectedDeck);
    els.exportDeck.addEventListener('click', function () { openExport('selected'); });
    els.exportSelected.addEventListener('click', function () { openExport('selected'); });
    els.exportJson.addEventListener('click', function () { openExport('selected', 'json'); });
    els.exportAll.addEventListener('click', function () { openExport('all'); });

    els.fileInput.addEventListener('change', handleFileInput);
    els.welcomeFileInput.addEventListener('change', handleFileInput);
    els.welcomeDropzone.addEventListener('dragover', function (event) { event.preventDefault(); els.welcomeDropzone.classList.add('is-dragging'); });
    els.welcomeDropzone.addEventListener('dragleave', function () { els.welcomeDropzone.classList.remove('is-dragging'); });
    els.welcomeDropzone.addEventListener('drop', function (event) {
      event.preventDefault();
      els.welcomeDropzone.classList.remove('is-dragging');
      const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
      if (file) handleFile(file);
    });

    els.deckList.addEventListener('click', function (event) {
      const item = event.target.closest('[data-lubi-deck-id]');
      if (!item) return;
      selectedId = item.getAttribute('data-lubi-deck-id');
      renderAll();
    });

    els.name.addEventListener('input', function () {
      const deck = selectedDeck();
      if (!deck) return;
      deck.name = els.name.value;
      markDirty(deck);
      els.selectedDeckTitle.textContent = deck.name || t('newDeckName');
      renderDeckList();
    });
    els.description.addEventListener('input', function () {
      const deck = selectedDeck();
      if (!deck) return;
      deck.description = els.description.value;
      markDirty(deck);
    });
    els.cardList.addEventListener('input', function (event) {
      const field = event.target.getAttribute && event.target.getAttribute('data-field');
      if (!field) return;
      const deck = selectedDeck();
      const row = event.target.closest('[data-lubi-card-id]');
      if (!deck || !row) return;
      const card = deck.cards.find(function (item) { return item.id === row.getAttribute('data-lubi-card-id'); });
      if (!card) return;
      card[field] = event.target.value;
      row.classList.remove('is-invalid');
      markDirty(deck);
    });
    els.cardList.addEventListener('click', function (event) {
      const button = event.target.closest('[data-lubi-action="delete-editor-card"]');
      if (!button) return;
      const deck = selectedDeck();
      if (!deck) return;
      const id = button.getAttribute('data-lubi-card-id');
      deck.cards = deck.cards.filter(function (card) { return card.id !== id; });
      markDirty(deck);
      renderSelectedDeck();
    });

    els.unlockFile.addEventListener('click', unlockFile);
    els.openPassword.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') unlockFile();
    });
    $$('input[name="editorExportFormat"]').forEach(function (input) {
      input.addEventListener('change', toggleExportPassword);
    });
    els.downloadExport.addEventListener('click', downloadExport);
  }

  function selectedDeck() {
    return decks.find(function (deck) { return deck.id === selectedId; }) || null;
  }

  function markDirty(deck) {
    if (!deck) return;
    deck.dirty = true;
    updateDirtyBadge();
    renderDeckList();
    updateTotals();
  }

  function updateTotals() {
    if (!els.deckCount || !els.totalCards) return;
    els.deckCount.textContent = decksLabel(decks.length);
    els.totalCards.textContent = cardsLabel(decks.reduce(function (sum, deck) { return sum + countCards(deck); }, 0));
  }

  function hasDirty() {
    return decks.some(function (deck) { return deck.dirty; });
  }

  function updateDirtyBadge() {
    els.dirtyBadge.hidden = !hasDirty();
  }

  function countCards(deck) {
    return (deck.cards || []).filter(function (card) {
      return String(card.front || '').trim() || String(card.back || '').trim();
    }).length;
  }

  function renderAll() {
    if (!decks.length) {
      els.welcome.hidden = false;
      els.workspace.hidden = true;
      els.dirtyBadge.hidden = true;
      return;
    }
    if (!selectedDeck()) selectedId = decks[0].id;
    els.welcome.hidden = true;
    els.workspace.hidden = false;
    renderDeckList();
    renderSelectedDeck();
    updateTotals();
    updateDirtyBadge();
  }

  function renderDeckList() {
    els.deckList.innerHTML = decks.map(function (deck) {
      return [
        '<button class="deck-list-item' + (deck.id === selectedId ? ' is-active' : '') + '" type="button" data-lubi-deck-id="' + deck.id + '">',
        '  <span class="deck-list-item__dot"></span>',
        '  <span class="deck-list-item__body">',
        '    <span class="deck-list-item__name">' + escape(deck.name || t('newDeckName')) + '</span>',
        '    <span class="deck-list-item__meta">' + escape(cardsLabel(countCards(deck))) + '</span>',
        '  </span>',
        deck.dirty ? '<span class="deck-list-item__dirty" title="' + escape(t('unsaved')) + '"></span>' : '',
        '</button>'
      ].join('');
    }).join('');
  }

  function renderSelectedDeck() {
    const deck = selectedDeck();
    if (!deck) return;
    els.selectedDeckTitle.textContent = deck.name || t('newDeckName');
    els.workspaceTitle.textContent = deck.name || t('editorBadge');
    els.name.value = deck.name || '';
    els.description.value = deck.description || '';
    renderCards(deck);
  }

  function renderCards(deck) {
    if (!deck.cards || !deck.cards.length) {
      els.cardList.innerHTML = '<div class="editor-empty">' + escape(t('editorEmptyCards')) + '<div style="margin-top:14px"><button class="btn btn--primary btn--sm" type="button" id="emptyAddCardBtn">' + escape(t('addCard')) + '</button></div></div>';
      const btn = $('#emptyAddCardBtn');
      if (btn) btn.addEventListener('click', addCard);
      return;
    }
    els.cardList.innerHTML = deck.cards.map(function (card, index) {
      return [
        '<div class="card-editor-row" data-lubi-card-id="' + card.id + '">',
        '  <span class="card-editor-row__num">' + (index + 1) + '</span>',
        '  <div class="card-editor-row__fields">',
        '    <textarea data-field="front" rows="2" placeholder="' + escape(t('frontPlaceholder')) + '" aria-label="' + escape(t('frontLanguage')) + '">' + escape(card.front) + '</textarea>',
        '    <textarea data-field="back" rows="2" placeholder="' + escape(t('backPlaceholder')) + '" aria-label="' + escape(t('backLanguage')) + '">' + escape(card.back) + '</textarea>',
        '  </div>',
        '  <button class="icon-btn icon-btn--danger card-editor-row__delete" type="button" data-lubi-action="delete-editor-card" data-lubi-card-id="' + card.id + '" title="' + escape(t('deleteCard')) + '" aria-label="' + escape(t('deleteCard')) + '">',
        '    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/><path d="M10 11v6M14 11v6"/></svg>',
        '  </button>',
        '</div>'
      ].join('');
    }).join('');
  }

  function createNewDeck() {
    const deck = {
      id: KK.uid('deck'),
      name: t('newDeckName'),
      description: '',
      langFront: 'de',
      langBack: 'en',
      dirty: true,
      cards: [{ id: KK.uid('card'), type: 'normal_card', front: '', back: '' }]
    };
    decks.push(deck);
    selectedId = deck.id;
    renderAll();
    UI.toast(t('deckAdded'));
    setTimeout(function () {
      if (els.name) {
        els.name.focus();
        els.name.select();
      }
    }, 40);
  }

  function addCard() {
    const deck = selectedDeck();
    if (!deck) return;
    deck.cards.push({ id: KK.uid('card'), type: 'normal_card', front: '', back: '' });
    markDirty(deck);
    renderSelectedDeck();
    const rows = $$('.card-editor-row', els.cardList);
    const last = rows[rows.length - 1];
    if (last) {
      const textarea = last.querySelector('textarea[data-field="front"]');
      if (textarea) textarea.focus();
    }
  }

  async function deleteSelectedDeck() {
    const deck = selectedDeck();
    if (!deck) return;
    const ok = await UI.confirm({
      title: t('deleteDeckTitle'),
      message: t('deleteDeckText', { name: deck.name || t('newDeckName') }),
      confirmText: t('deleteDeckConfirm'),
      cancelText: t('cancel'),
      danger: true
    });
    if (!ok) return;
    decks = decks.filter(function (item) { return item.id !== deck.id; });
    selectedId = decks.length ? decks[0].id : null;
    renderAll();
    UI.toast(t('deckDeleted'));
  }

  function openFilePicker() {
    els.fileInput.value = '';
    els.fileInput.click();
  }

  function handleFileInput(event) {
    const file = event.target.files && event.target.files[0];
    if (file) handleFile(file);
    event.target.value = '';
  }

  async function handleFile(file) {
    try {
      const buffer = await readFileBuffer(file);
      if (LUB.isLubBuffer(buffer)) {
        const info = LUB.inspectLub(buffer);
        if (info.passwordProtected) {
          pendingBuffer = buffer;
          pendingName = file.name;
          els.openPassword.value = '';
          els.openPasswordError.innerHTML = '';
          UI.openModal('passwordModal');
          setTimeout(function () { try { els.openPassword.focus(); } catch (_) {} }, 40);
          return;
        }
        const payload = await LUB.decryptLub(buffer);
        addImportedDecks(KK.parseJsonToDecks(payload, KK.fileBaseName(file.name)));
      } else {
        if (/\.lub$/i.test(file.name)) throw makeError('NOT_LUB');
        const text = new TextDecoder().decode(buffer);
        addImportedDecks(KK.parseJsonToDecks(text, KK.fileBaseName(file.name)));
      }
    } catch (err) {
      UI.toast(importErrorMessage(err), 'error');
    }
  }

  async function unlockFile() {
    if (!pendingBuffer) return;
    if (!els.openPassword.value) {
      els.openPasswordError.innerHTML = '<div class="error-box">' + escape(t('passwordRequired')) + '</div>';
      return;
    }
    UI.setButtonLoading(els.unlockFile, true, t('unlock'));
    try {
      const payload = await LUB.decryptLub(pendingBuffer, els.openPassword.value);
      const parsed = KK.parseJsonToDecks(payload, KK.fileBaseName(pendingName));
      pendingBuffer = null;
      UI.closeModal('passwordModal');
      addImportedDecks(parsed);
    } catch (err) {
      els.openPasswordError.innerHTML = '<div class="error-box">' + escape(importErrorMessage(err)) + '</div>';
    } finally {
      UI.setButtonLoading(els.unlockFile, false);
    }
  }

  function addImportedDecks(imported) {
    if (!imported || !imported.length) return;
    const firstId = KK.uid('deck');
    imported.forEach(function (raw, index) {
      decks.push({
        id: index === 0 ? firstId : KK.uid('deck'),
        name: raw.name,
        description: raw.description || '',
        langFront: raw.langFront || 'de',
        langBack: raw.langBack || 'en',
        dirty: true,
        cards: raw.cards.map(function (card) {
          return {
            id: KK.uid('card'),
            type: card.type || 'normal_card',
            front: String(card.front || '').trim(),
            back: String(card.back || '').trim()
          };
        })
      });
    });
    selectedId = firstId;
    renderAll();
    UI.toast(t('imported', { decks: decksLabel(imported.length) }));
  }

  function makeError(code) {
    const err = new Error(code);
    err.code = code;
    return err;
  }

  function importErrorMessage(err) {
    const code = err && err.code;
    if (code === 'INVALID_JSON') return t('invalidJson');
    if (code === 'NO_CARDS' || code === 'EMPTY') return t('noCards');
    if (code === 'NOT_LUB' || code === 'INVALID_LUB') return t('notLub');
    if (code === 'WRONG_PASSWORD') return t('wrongPassword');
    if (code === 'PASSWORD_REQUIRED') return t('passwordRequired');
    return t('fileReadError');
  }

  function readFileBuffer(file) {
    if (file && typeof file.arrayBuffer === 'function') return file.arrayBuffer();
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  }

  function openExport(mode, format) {
    exportMode = mode;
    if (mode === 'all') {
      if (!decks.length) {
        UI.toast(t('noDecks'), 'error');
        return;
      }
      els.exportDescription.textContent = t('allExportText', { decks: decksLabel(decks.length) });
    } else {
      const deck = selectedDeck();
      if (!deck) return;
      els.exportDescription.textContent = t('selectedDeckExport', { name: deck.name || t('newDeckName') });
    }
    els.exportPassword.value = '';
    const radio = $('input[name="editorExportFormat"][value="' + (format || 'lub') + '"]');
    if (radio) radio.checked = true;
    toggleExportPassword();
    UI.openModal('exportModal');
  }

  function toggleExportPassword() {
    const selected = $('input[name="editorExportFormat"]:checked');
    els.exportPasswordWrap.hidden = !selected || selected.value !== 'lub';
  }

  function prepareDecksForExport() {
    const source = exportMode === 'all' ? decks : [selectedDeck()].filter(Boolean);
    if (!source.length) throw makeError('NO_CARDS');
    const prepared = [];
    source.forEach(function (deck) {
      const cards = [];
      let incomplete = false;
      (deck.cards || []).forEach(function (card) {
        const front = String(card.front || '').trim();
        const back = String(card.back || '').trim();
        if (!front && !back) return;
        if (!front || !back) {
          incomplete = true;
          const row = $('[data-lubi-card-id="' + card.id + '"]', els.cardList);
          if (row) row.classList.add('is-invalid');
          return;
        }
        cards.push({ type: card.type || 'normal_card', front: front, back: back });
      });
      if (incomplete) {
        const err = makeError('INCOMPLETE');
        err.deckName = deck.name;
        throw err;
      }
      if (!cards.length && exportMode !== 'all') throw makeError('NO_CARDS');
      if (cards.length) {
        prepared.push({
          name: deck.name || t('newDeckName'),
          description: deck.description || '',
          langFront: deck.langFront || 'de',
          langBack: deck.langBack || 'en',
          cards: cards
        });
      }
    });
    if (!prepared.length) throw makeError('NO_CARDS');
    return prepared;
  }

  async function downloadExport() {
    const selected = $('input[name="editorExportFormat"]:checked');
    const format = selected ? selected.value : 'lub';
    UI.setButtonLoading(els.downloadExport, true, t('download'));
    try {
      const prepared = prepareDecksForExport();
      const name = exportMode === 'all'
        ? t('allDecksName')
        : (prepared[0].name || 'karteikarten');
      const base = KK.sanitizeFilename(name);
      if (format === 'json') {
        const data = exportMode === 'all'
          ? { decks: prepared.map(function (deck) { return KK.serializeDeck(deck); }) }
          : KK.deckToJson(prepared[0]);
        UI.downloadText(JSON.stringify(data, null, 2), base + '.json', 'application/json;charset=utf-8');
      } else {
        const bytes = await LUB.encryptLub(prepared, { password: els.exportPassword.value });
        UI.downloadBlob(new Blob([bytes], { type: 'application/octet-stream' }), base + '.lub');
      }
      if (exportMode === 'all') {
        decks.forEach(function (deck) { deck.dirty = false; });
      } else {
        const deck = selectedDeck();
        if (deck) deck.dirty = false;
      }
      renderAll();
      UI.closeModal('exportModal');
      UI.toast(t('exported'));
    } catch (err) {
      if (err && err.code === 'INCOMPLETE') {
        UI.toast(t('incompleteCards'), 'error');
      } else if (err && err.code === 'NO_CARDS') {
        UI.toast(t('noCardsToExport'), 'error');
      } else {
        UI.toast(t('exportFailed'), 'error');
      }
    } finally {
      UI.setButtonLoading(els.downloadExport, false);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
