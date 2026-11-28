/* LUBI's Flashcards – mobile & tablet extras
   - extra UI strings for the install banner and touch hints
   - service worker registration (offline / home screen)
   Load this after languages*.js and before app.js / editor.js. */
(function () {
  'use strict';

  var EXTRA = {
    de: {
      installTitle: "Als App auf dem Gerät",
      installText: "Starte LUBI's Flashcards direkt vom Home-Bildschirm – ohne Browserleiste und offline.",
      installIosText: "Tippe in Safari auf „Teilen“ und dann auf „Zum Home-Bildschirm“.",
      installManualText: "Öffne das Browsermenü und wähle „Zum Startbildschirm hinzufügen“.",
      installAction: "Installieren",
      installDone: "App installiert. Viel Spaß!",
      installAlready: "Du nutzt die App bereits im App-Modus.",
      installUnavailable: "Installation ist in diesem Browser nicht verfügbar. Nutze Chrome, Edge oder Safari.",
      installFooter: "Als App installieren",
      installClose: "Hinweis schließen",
      swipeHint: "Wischen: links = nochmal · rechts = gewusst",
      storageFailed: "Speichern fehlgeschlagen! Deine Karten sind nicht gesichert – bitte als .lub exportieren.",
      storageRestored: "Die gespeicherten Karten waren beschädigt und wurden aus der Sicherung wiederhergestellt.",
      backupTitle: "Automatische Sicherung",
      backupOff: "Noch kein Ordner gewählt. Wähle einen Ordner – dort landet bei jeder Änderung eine .lub-Datei.",
      backupReady: "Sicherung aktiv: {folder}",
      backupAgain: "Bitte einmal bestätigen, damit weiter gesichert wird: {folder}",
      backupChoose: "Ordner wählen",
      backupNow: "Jetzt sichern",
      backupForget: "Vergessen",
      backupDone: "Sicherung geschrieben: {file}",
      backupFailed: "Sicherung fehlgeschlagen. Bitte den Ordner erneut wählen.",
      backupNoDecks: "Noch keine Karten zum Sichern.",
      backupUnsupported: "Dieser Browser kann nicht in einen Ordner sichern. Nutze Chrome oder Edge – oder exportiere die Pakete als .lub.",
      themeToDark: "Dunkles Design einschalten",
      themeToLight: "Helles Design einschalten"
    },
    en: {
      installTitle: "Get the app on this device",
      installText: "Open LUBI's Flashcards straight from your home screen – no browser bar, works offline.",
      installIosText: "In Safari, tap Share, then “Add to Home Screen”.",
      installManualText: "Open the browser menu and choose “Add to Home screen”.",
      installAction: "Install",
      installDone: "App installed. Enjoy!",
      installAlready: "You are already using the app mode.",
      installUnavailable: "Installation is not available in this browser. Use Chrome, Edge or Safari.",
      installFooter: "Install as app",
      installClose: "Dismiss",
      swipeHint: "Swipe: left = again · right = got it",
      storageFailed: "Saving failed! Your cards are not stored – please export them as .lub.",
      storageRestored: "Your saved cards were damaged and have been restored from the backup.",
      backupTitle: "Automatic backup",
      backupOff: "No folder chosen yet. Pick a folder – a .lub file is written there on every change.",
      backupReady: "Backup active: {folder}",
      backupAgain: "Please confirm once so the backup can continue: {folder}",
      backupChoose: "Choose folder",
      backupNow: "Back up now",
      backupForget: "Forget",
      backupDone: "Backup written: {file}",
      backupFailed: "Backup failed. Please choose the folder again.",
      backupNoDecks: "No cards to back up yet.",
      backupUnsupported: "This browser cannot write into a folder. Use Chrome or Edge – or export the decks as .lub.",
      themeToDark: "Switch to dark theme",
      themeToLight: "Switch to light theme"
    },
    zh: {
      installTitle: "安装到设备",
      installText: "从主屏幕直接打开 LUBI's Flashcards – 没有浏览器栏，也能离线使用。",
      installIosText: "在 Safari 中点按“分享”，然后选择“添加到主屏幕”。",
      installManualText: "打开浏览器菜单，选择“添加到主屏幕”。",
      installAction: "安装",
      installDone: "应用已安装，祝你学习愉快！",
      installAlready: "你已经在使用应用模式。",
      installUnavailable: "此浏览器不支持安装。请使用 Chrome、Edge 或 Safari。",
      installFooter: "安装为应用",
      installClose: "关闭提示",
      swipeHint: "滑动：左 = 再练一次 · 右 = 会了",
      storageFailed: "保存失败！你的卡片没有保存 – 请导出为 .lub。",
      storageRestored: "已保存的卡片损坏，已从备份恢复。",
      backupTitle: "自动备份",
      backupOff: "尚未选择文件夹。选择一个文件夹，每次更改都会写入一个 .lub 文件。",
      backupReady: "备份已启用：{folder}",
      backupAgain: "请确认一次以便继续备份：{folder}",
      backupChoose: "选择文件夹",
      backupNow: "立即备份",
      backupForget: "忘记",
      backupDone: "备份已写入：{file}",
      backupFailed: "备份失败。请重新选择文件夹。",
      backupNoDecks: "还没有可备份的卡片。",
      backupUnsupported: "此浏览器无法写入文件夹。请使用 Chrome 或 Edge，或将卡片组导出为 .lub。",
      themeToDark: "开启深色主题",
      themeToLight: "开启浅色主题"
    },
    es: {
      installTitle: "Instalar en este dispositivo",
      installText: "Abre LUBI's Flashcards desde la pantalla de inicio, sin barra del navegador y sin conexión.",
      installIosText: "En Safari, toca Compartir y luego «Añadir a pantalla de inicio».",
      installManualText: "Abre el menú del navegador y elige «Añadir a pantalla de inicio».",
      installAction: "Instalar",
      installDone: "App instalada. ¡Disfruta!",
      installAlready: "Ya estás usando el modo app.",
      installUnavailable: "La instalación no está disponible en este navegador. Usa Chrome, Edge o Safari.",
      installFooter: "Instalar como app",
      installClose: "Cerrar aviso",
      swipeHint: "Desliza: izquierda = otra vez · derecha = la sé",
      storageFailed: "¡No se pudo guardar! Tus tarjetas no están guardadas: expórtalas como .lub.",
      storageRestored: "Las tarjetas guardadas estaban dañadas y se han restaurado desde la copia de seguridad.",
      backupTitle: "Copia de seguridad automática",
      backupOff: "Aún no hay carpeta elegida. Elige una carpeta: en cada cambio se escribe allí un archivo .lub.",
      backupReady: "Copia activa: {folder}",
      backupAgain: "Confirma una vez para seguir con la copia: {folder}",
      backupChoose: "Elegir carpeta",
      backupNow: "Copiar ahora",
      backupForget: "Olvidar",
      backupDone: "Copia escrita: {file}",
      backupFailed: "Error al copiar. Vuelve a elegir la carpeta.",
      backupNoDecks: "Todavía no hay tarjetas que copiar.",
      backupUnsupported: "Este navegador no puede escribir en una carpeta. Usa Chrome o Edge, o exporta los mazos como .lub.",
      themeToDark: "Activar el tema oscuro",
      themeToLight: "Activar el tema claro"
    },
    fr: {
      installTitle: "Installer sur cet appareil",      installText: "Ouvre LUBI's Flashcards depuis l'écran d'accueil, sans barre du navigateur et hors ligne.",
      installIosText: "Dans Safari, touche Partager puis « Sur l'écran d'accueil ».",
      installManualText: "Ouvre le menu du navigateur et choisis « Ajouter à l'écran d'accueil ».",
      installAction: "Installer",
      installDone: "Application installée. Bon apprentissage !",
      installAlready: "Tu utilises déjà le mode application.",
      installUnavailable: "L'installation n'est pas disponible dans ce navigateur. Utilise Chrome, Edge ou Safari.",
      installFooter: "Installer comme app",
      installClose: "Fermer l'info",
      uiLanguage: "Langue de l'interface",
      swipeHint: "Glisse : gauche = à revoir · droite = je sais",
      storageFailed: "Échec de l'enregistrement ! Tes cartes ne sont pas sauvegardées — exporte-les en .lub.",
      storageRestored: "Tes cartes enregistrées étaient endommagées et ont été restaurées depuis la sauvegarde.",
      backupTitle: "Sauvegarde automatique",
      backupOff: "Aucun dossier choisi. Choisis un dossier : un fichier .lub y est écrit à chaque modification.",
      backupReady: "Sauvegarde active : {folder}",
      backupAgain: "Confirme une fois pour continuer la sauvegarde : {folder}",
      backupChoose: "Choisir un dossier",
      backupNow: "Sauvegarder",
      backupForget: "Oublier",
      backupDone: "Sauvegarde écrite : {file}",
      backupFailed: "Échec de la sauvegarde. Choisis à nouveau le dossier.",
      backupNoDecks: "Pas encore de cartes à sauvegarder.",
      backupUnsupported: "Ce navigateur ne peut pas écrire dans un dossier. Utilise Chrome ou Edge, ou exporte les paquets en .lub.",
      themeToDark: "Activer le thème sombre",
      themeToLight: "Activer le thème clair"
    },
    it: {
      installTitle: "Installa sul dispositivo",
      installText: "Apri LUBI's Flashcards direttamente dalla schermata Home, senza barra del browser e anche offline.",
      installIosText: "In Safari tocca Condividi, poi «Aggiungi alla schermata Home».",
      installManualText: "Apri il menu del browser e scegli «Aggiungi alla schermata Home».",
      installAction: "Installa",
      installDone: "App installata. Buono studio!",
      installAlready: "Stai già usando la modalità app.",
      installUnavailable: "L'installazione non è disponibile in questo browser. Usa Chrome, Edge o Safari.",
      installFooter: "Installa come app",
      installClose: "Chiudi avviso",
      swipeHint: "Scorri: sinistra = di nuovo · destra = lo so",
      storageFailed: "Salvataggio non riuscito! Le schede non sono salvate: esportale come .lub.",
      storageRestored: "Le schede salvate erano danneggiate e sono state ripristinate dal backup.",
      backupTitle: "Backup automatico",
      backupOff: "Nessuna cartella scelta. Scegli una cartella: a ogni modifica viene scritto lì un file .lub.",
      backupReady: "Backup attivo: {folder}",
      backupAgain: "Conferma una volta per continuare il backup: {folder}",
      backupChoose: "Scegli cartella",
      backupNow: "Esegui backup",
      backupForget: "Dimentica",
      backupDone: "Backup scritto: {file}",
      backupFailed: "Backup non riuscito. Scegli di nuovo la cartella.",
      backupNoDecks: "Ancora nessuna scheda da salvare.",
      backupUnsupported: "Questo browser non può scrivere in una cartella. Usa Chrome o Edge, oppure esporta i mazzi come .lub.",
      themeToDark: "Attiva il tema scuro",
      themeToLight: "Attiva il tema chiaro"
    },
    tr: {
      installTitle: "Cihaza uygulama olarak ekle",
      installText: "LUBI's Flashcards'ı ana ekranından doğrudan aç – tarayıcı çubuğu yok, çevrimdışı da çalışır.",
      installIosText: "Safari'de Paylaş'a, ardından “Ana Ekrana Ekle”ye dokun.",
      installManualText: "Tarayıcı menüsünü aç ve “Ana ekrana ekle”yi seç.",
      installAction: "Yükle",
      installDone: "Uygulama yüklendi. İyi çalışmalar!",
      installAlready: "Zaten uygulama modunu kullanıyorsun.",
      installUnavailable: "Bu tarayıcıda yükleme kullanılamıyor. Chrome, Edge veya Safari kullan.",
      installFooter: "Uygulama olarak yükle",
      installClose: "Bildirimi kapat",
      swipeHint: "Kaydır: sol = tekrar · sağ = biliyorum",
      storageFailed: "Kaydetme başarısız! Kartların kaydedilmedi – lütfen .lub olarak dışa aktar.",
      storageRestored: "Kayıtlı kartların bozulmuştu ve yedekten geri yüklendi.",
      backupTitle: "Otomatik yedekleme",
      backupOff: "Henüz klasör seçilmedi. Bir klasör seç – her değişiklikte oraya bir .lub dosyası yazılır.",
      backupReady: "Yedekleme etkin: {folder}",
      backupAgain: "Yedeklemenin sürmesi için bir kez onayla: {folder}",
      backupChoose: "Klasör seç",
      backupNow: "Şimdi yedekle",
      backupForget: "Unut",
      backupDone: "Yedek yazıldı: {file}",
      backupFailed: "Yedekleme başarısız. Lütfen klasörü yeniden seç.",
      backupNoDecks: "Henüz yedeklenecek kart yok.",
      backupUnsupported: "Bu tarayıcı bir klasöre yazamaz. Chrome veya Edge kullan ya da desteleri .lub olarak dışa aktar.",
      themeToDark: "Koyu temayı aç",
      themeToLight: "Açık temayı aç"
    }
  };

  function merge(target, source) {
    if (!target) return;
    Object.keys(source).forEach(function (key) {
      if (target[key] == null) target[key] = source[key];
    });
  }

  if (window.LUBI_I18N) {
    Object.keys(EXTRA).forEach(function (lang) {
      if (!window.LUBI_I18N[lang]) window.LUBI_I18N[lang] = {};
      merge(window.LUBI_I18N[lang], EXTRA[lang]);
    });
  }
  if (window.LUBI_IT) merge(window.LUBI_IT, EXTRA.it);
  if (window.LUBI_TR) merge(window.LUBI_TR, EXTRA.tr);

  // Offline-Cache und "Zum Startbildschirm" (nur über http/https,
  // damit der lokale Programm-Ordner per file:// unberührt bleibt).
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
