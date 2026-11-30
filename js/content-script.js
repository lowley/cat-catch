(function () {
    var _videoObj = [];
    var _videoSrc = [];
    var _key = new Set();
    var m3u8Text = new Map();

    const nasMedia = new Map();
    let nasFabHost = null;
    let nasFabButton = null;
    let nasFabBadge = null;
    let nasPanel = null;
    let nasPanelView = "scenes";
    let nasPagePresenceState = "unknown";
    let nasPagePresenceCacheKey = null;
    let nasMovieExtractionPlan = null;
    let nasMovieExtractionLoading = false;
    let nasMovieExtractionError = null;
    let nasMovieExtractionAttempts = 0;
    const nasSceneFrames = new Map();
    const nasSceneFrameStatus = new Map();
    const nasVideos = new Map();
    const nasTrace = [];
    const nasIsTopFrame = window.top === window;
    const nasIsStatusPage =
        location.hostname === "10.0.0.1" &&
        location.port === "9876" &&
        location.pathname.startsWith("/status");
    const nasIsHotMoviesDescriptionPage =
        nasIsTopFrame &&
        location.hostname === "www.hotmovies.com" &&
        /^\/\d+\/[^/]+\.html$/i.test(location.pathname) &&
        new URL(location.href).searchParams.get("viewpart") !== "videoplayer";

    const nasOwnSceneId = nasSceneIdFromUrl(location.href);
    if (!nasIsTopFrame && nasOwnSceneId) {
        chrome.runtime.sendMessage(
            { Message: "nasRegisterSceneFrame", sceneId: nasOwnSceneId },
            function () { void chrome.runtime.lastError; }
        );
    }

    const catCatchIsLocalNewTab =
        nasIsTopFrame &&
        /(?:^|\/)newtab\.html$/i.test(location.pathname);

    if (catCatchIsLocalNewTab) {
        initializeCatCatchLocalNewTab();
        return;
    }

    function initializeCatCatchLocalNewTab() {
        const run = function () {
            document.title = "CatCatch";

            document.head.insertAdjacentHTML(
                "beforeend",
                `<style>
                    :root { color-scheme: dark; }
                    * { box-sizing: border-box; }
                    body {
                        margin: 0;
                        min-height: 100vh;
                        background:
                            linear-gradient(rgba(255,255,255,.018) 1px, transparent 1px),
                            linear-gradient(90deg, rgba(255,255,255,.018) 1px, transparent 1px),
                            #0b0f12;
                        background-size: 28px 28px;
                        color: #e9f1f4;
                        font-family: Arial, Helvetica, sans-serif;
                    }
                    .cc-home {
                        width: min(1180px, calc(100% - 32px));
                        margin: 0 auto;
                        padding: 22px 0 48px;
                    }
                    .cc-actions {
                        display: flex;
                        gap: 10px;
                        align-items: center;
                        flex-wrap: wrap;
                        margin-bottom: 26px;
                    }
                    .cc-tech {
                        border: 1px solid #4d6973;
                        border-radius: 4px;
                        padding: 10px 15px;
                        background: linear-gradient(180deg, #1c2b31, #11191d);
                        color: #dffaff;
                        font-family: "Bank Gothic", "Eurostile", "Microgramma", "Arial Narrow", sans-serif;
                        font-size: 13px;
                        font-weight: 700;
                        letter-spacing: .12em;
                        text-transform: uppercase;
                        text-decoration: none;
                        cursor: pointer;
                    }
                    .cc-tech:hover {
                        border-color: #66dce7;
                        color: white;
                        box-shadow: 0 0 16px rgba(102,220,231,.13);
                    }
                    .cc-status {
                        color: #8ea2ab;
                        font-size: 12px;
                    }
                    .cc-section {
                        border-top: 1px solid #26323a;
                        padding-top: 20px;
                    }
                    .cc-title {
                        margin: 0 0 4px;
                        font-family: "Bank Gothic", "Eurostile", "Microgramma", "Arial Narrow", sans-serif;
                        font-size: 28px;
                        letter-spacing: .09em;
                        text-transform: uppercase;
                    }
                    .cc-subtitle {
                        margin: 0 0 18px;
                        color: #8ea2ab;
                        font-size: 13px;
                    }
                    .cc-group {
                        margin-bottom: 18px;
                        padding: 14px;
                        border: 1px solid #26323a;
                        border-radius: 10px;
                        background: rgba(18,24,29,.88);
                    }
                    .cc-group-title {
                        margin: 0 0 11px;
                        color: #66dce7;
                        font-size: 13px;
                        letter-spacing: .08em;
                        text-transform: uppercase;
                    }
                    .cc-grid {
                        display: grid;
                        grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
                        gap: 9px;
                    }
                    .cc-link {
                        display: block;
                        min-width: 0;
                        padding: 11px 12px;
                        border: 1px solid #253139;
                        border-radius: 7px;
                        background: #182129;
                        color: #e9f1f4;
                        text-decoration: none;
                        white-space: nowrap;
                        overflow: hidden;
                        text-overflow: ellipsis;
                    }
                    .cc-link:hover {
                        border-color: #3f6971;
                        background: #1c2930;
                    }
                    .cc-empty {
                        color: #8ea2ab;
                        padding: 20px 0;
                    }
                    @media (max-width: 640px) {
                        .cc-home { width: calc(100% - 20px); padding-top: 14px; }
                        .cc-tech { font-size: 12px; padding: 9px 11px; }
                        .cc-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                    }
                </style>`
            );

            document.body.innerHTML = `
                <main class="cc-home">
                    <section class="cc-actions">
                        <button id="cc-download" class="cc-tech" type="button">Télécharger CatCatch</button>
                        <a id="cc-vidaexo" class="cc-tech" href="vidaexo://catalog/start">Vidaexo</a>
                        <span id="cc-status" class="cc-status"></span>
                    </section>
                    <section class="cc-section">
                        <h1 class="cc-title">Favoris</h1>
                        <p class="cc-subtitle">Accueil CatCatch</p>
                        <div id="cc-bookmarks"></div>
                    </section>
                </main>
            `;

            const status = document.getElementById("cc-status");
            const bookmarks = document.getElementById("cc-bookmarks");

            document.getElementById("cc-download").addEventListener("click", function () {
                status.textContent = "Téléchargement…";

                chrome.runtime.sendMessage(
                    { Message: "newTabDownloadCrx" },
                    function (response) {
                        if (chrome.runtime.lastError || !response?.ok) {
                            status.textContent = "Téléchargement impossible.";
                            return;
                        }

                        status.textContent = "Téléchargement lancé.";
                    }
                );
            });

            chrome.runtime.sendMessage(
                { Message: "newTabGetBookmarks" },
                function (response) {
                    if (chrome.runtime.lastError || !response?.ok || !Array.isArray(response.tree)) {
                        bookmarks.innerHTML = '<div class="cc-empty">Impossible de lire les favoris.</div>';
                        return;
                    }

                    renderCatCatchBookmarks(bookmarks, response.tree);
                }
            );
        };

        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", run, { once: true });
        } else {
            run();
        }
    }

    function renderCatCatchBookmarks(container, tree) {
        const groups = [];

        function collect(node, path) {
            if (!node?.children) {
                return;
            }

            const direct = node.children.filter(function (child) {
                return Boolean(child.url);
            });

            if (direct.length > 0) {
                groups.push({
                    title: path.length > 0 ? path.join(" / ") : "Favoris",
                    entries: direct
                });
            }

            node.children.forEach(function (child) {
                if (!child.url && child.children) {
                    const title = String(child.title || "").trim();
                    collect(child, title ? path.concat(title) : path);
                }
            });
        }

        if (tree[0]) {
            collect(tree[0], []);
        }

        container.innerHTML = "";

        if (groups.length === 0) {
            container.innerHTML = '<div class="cc-empty">Aucun favori à afficher.</div>';
            return;
        }

        groups.forEach(function (group) {
            const section = document.createElement("section");
            section.className = "cc-group";

            const heading = document.createElement("h2");
            heading.className = "cc-group-title";
            heading.textContent = group.title;

            const grid = document.createElement("div");
            grid.className = "cc-grid";

            group.entries.forEach(function (entry) {
                const link = document.createElement("a");
                link.className = "cc-link";
                link.href = entry.url;
                link.textContent = entry.title || entry.url;
                link.title = entry.title || entry.url;
                grid.appendChild(link);
            });

            section.appendChild(heading);
            section.appendChild(grid);
            container.appendChild(section);
        });
    }

    function nasAddTrace(stage, details = {}) {
        const text = Object.entries(details)
            .filter(([, value]) => value !== undefined && value !== null && value !== "")
            .map(([key, value]) => key + "=" + String(value))
            .join(" · ");

        nasTrace.push({
            time: new Date().toLocaleTimeString(),
            stage: stage,
            details: text
        });

        if (nasTrace.length > 80) {
            nasTrace.shift();
        }


    }

    // In scene-rebuild, Vidaexo replaces the movie iframe with one iframe per
    // scene. Never validate the old, deliberately removed movie iframe at SEND.
    function nasHotMoviesFullPlayerStatus() {
        if (!nasIsHotMoviesDescriptionPage) {
            return { ok: true };
        }

        if (!Array.isArray(nasMovieExtractionPlan?.scenes) ||
            nasMovieExtractionPlan.scenes.length === 0) {
            return { ok: false, error: "Plan de scenes Vidaexo indisponible" };
        }

        const selected = getNasRenderableVideos()
            .map(([, video]) => video)
            .filter(video => video.includeSelected !== false &&
                video.selected >= 0 && Boolean(video.variants[video.selected]));

        if (!selected.length) {
            return { ok: false, error: "Aucune scene selectionnee" };
        }

        for (const video of selected) {
            const sceneId = String(video.sceneId || "");
            const iframe = nasSceneFrames.get(sceneId);
            const state = nasSceneFrameStatus.get(sceneId);
            const scene = nasSceneById(sceneId);

            if (!sceneId || !scene || !iframe || !iframe.isConnected || !state) {
                return {
                    ok: false,
                    error: "Lecteur de scene absent ou non associe au plan Vidaexo"
                };
            }

            // The iframe load event proves only that a document loaded.
            // Association with a detected HLS playlist is required as well.
            if (!state.loadSeen || !state.extensionReady || !state.sceneStreamReady) {
                return {
                    ok: false,
                    error: "Scene " + (scene.indexInFilm || sceneId) +
                        " : lecteur ou flux integral non confirme"
                };
            }
        }

        return { ok: true };
    }

    function nasLoadHotMoviesPlayerInBackground() {
        if (!nasIsTopFrame) {
            return;
        }

        const url = new URL(location.href);

        if (url.hostname !== "www.hotmovies.com") {
            return;
        }

        // Ne rien faire si nous sommes déjà sur la page du lecteur
        if (url.searchParams.get("viewpart") === "videoplayer") {
            return;
        }

        // Seulement les pages vidéo du type /1234567/nom-video.html
        if (!/^\/\d+\/[^/]+\.html$/i.test(url.pathname)) {
            return;
        }

        // Évite de créer l'iframe plusieurs fois
        if (document.getElementById("catcatch-hotmovies-player")) {
            return;
        }

        const playerUrl = new URL(url.href);
        playerUrl.searchParams.set("viewpart", "videoplayer");

        const iframe = document.createElement("iframe");
        iframe.id = "catcatch-hotmovies-player";
        iframe.src = playerUrl.href;

        iframe.style.position = "fixed";
        iframe.style.width = "1px";
        iframe.style.height = "1px";
        iframe.style.left = "-10000px";
        iframe.style.top = "-10000px";
        iframe.style.opacity = "0";
        iframe.style.pointerEvents = "none";
        iframe.style.border = "0";

        document.documentElement.appendChild(iframe);
    }

    function createNasStatusBackButton() {
        if (document.getElementById("catcatch-nas-status-back")) {
            return;
        }

        const button = document.createElement("button");
        button.id = "catcatch-nas-status-back";
        button.textContent = "←";
        button.title = "Retour à la page vidéo";

        Object.assign(button.style, {
            position: "fixed",
            top: "14px",
            right: "14px",
            width: "46px",
            height: "46px",
            border: "0",
            borderRadius: "50%",
            background: "#222",
            color: "white",
            fontSize: "28px",
            lineHeight: "46px",
            textAlign: "center",
            zIndex: "2147483647",
            boxShadow: "0 3px 12px rgba(0,0,0,.45)",
            cursor: "pointer"
        });

        button.addEventListener("click", function () {
            chrome.runtime.sendMessage({
                Message: "nasCloseStatus"
            });
        });

        document.documentElement.appendChild(button);
    }

    if (nasIsTopFrame) {
        if (nasIsStatusPage) {
            createNasStatusBackButton();
        } else {
            prepareNasFab();
            checkNasPagePresence();
            nasLoadHotMoviesPlayerInBackground();
        }
    }

    function toggleNasPanel() {
        if (nasPanel) {
            nasPanel.remove();
            nasPanel = null;
            return;
        }

        nasPanel = document.createElement("div");
        nasPanel.style.position = "fixed";
        nasPanel.style.left = "12px";
        nasPanel.style.right = "12px";
        nasPanel.style.bottom = "150px";
        nasPanel.style.maxHeight = "65vh";
        nasPanel.style.overflowY = "auto";
        nasPanel.style.background = "#111";
        nasPanel.style.color = "white";
        nasPanel.style.borderRadius = "16px";
        nasPanel.style.zIndex = "2147483647";
        nasPanel.style.fontFamily = "sans-serif";
        nasPanel.style.boxShadow = "0 4px 24px rgba(0,0,0,.55)";

        document.documentElement.appendChild(nasPanel);

        // A file may have been deleted on the NAS since the previous opening.
        // Refresh both page and media presence instead of trusting cached badges.
        checkNasPagePresence(true);
        for (const video of nasVideos.values()) {
            video.presenceCacheKey = null;
        }
        renderNasPanel();
    }

    function nasExtractHotMoviesCoverUrl() {
        const selectors = [
            'meta[property="og:image:secure_url"]',
            'meta[property="og:image"]',
            'meta[name="twitter:image"]',
            'meta[name="twitter:image:src"]',
            'link[rel="image_src"]'
        ];

        for (const selector of selectors) {
            const element = document.querySelector(selector);
            const raw = element?.getAttribute("content") || element?.getAttribute("href") || "";
            if (!raw.trim()) {
                continue;
            }

            try {
                const absolute = new URL(raw.trim(), location.href);
                if (absolute.protocol === "https:" || absolute.protocol === "http:") {
                    return absolute.href;
                }
            } catch (_) {
                // Ignore malformed candidates and continue with the next selector.
            }
        }

        const imageCandidates = Array.from(document.images)
            .map(function (image) {
                const src = image.currentSrc || image.src || "";
                const width = Number(image.naturalWidth || image.width || 0);
                const height = Number(image.naturalHeight || image.height || 0);
                return { src, area: width * height };
            })
            .filter(function (candidate) {
                return candidate.src && /^https?:/i.test(candidate.src);
            })
            .sort(function (a, b) {
                return b.area - a.area;
            });

        return imageCandidates[0]?.src || null;
    }

    async function nasDownloadCoverBase64(url) {
        if (!url) {
            return null;
        }

        try {
            const response = await fetch(url, {
                method: "GET",
                credentials: "include",
                cache: "force-cache"
            });

            if (!response.ok) {
                return null;
            }

            const blob = await response.blob();
            if (!blob.type.startsWith("image/")) {
                return null;
            }

            return await new Promise(function (resolve) {
                const reader = new FileReader();
                reader.onload = function () {
                    const dataUrl = String(reader.result || "");
                    const comma = dataUrl.indexOf(",");
                    resolve(comma >= 0 ? dataUrl.substring(comma + 1) : null);
                };
                reader.onerror = function () { resolve(null); };
                reader.readAsDataURL(blob);
            });
        } catch (_) {
            return null;
        }
    }

    function getNasSourceUrl() {
        const current = new URL(location.href);

        // On HotMovies the identity of a movie page is its real path.
        // Do not trust rel=canonical / og:url here: they may be generic.
        if (
            current.hostname === "www.hotmovies.com" &&
            /^\/\d+\/[^/]+\.html$/i.test(current.pathname)
        ) {
            return current.origin + current.pathname;
        }

        const canonical = document.querySelector('link[rel="canonical"]')?.href || "";
        const ogUrl = document.querySelector('meta[property="og:url"]')?.content || "";
        return String(canonical || ogUrl || current.href).trim();
    }

    function nasInitialFilename(video) {
        const baseName = String(video?.title || document.title || "video").trim() || "video";
        return /\.[A-Za-z0-9]{2,5}$/.test(baseName)
            ? baseName
            : baseName + ".mp4";
    }

    function updateNasFabPresence() {
        if (!nasFabButton) return;

        const present =
            nasPagePresenceState === "present" ||
            Array.from(nasVideos.values()).some(function (video) {
                return video.presenceState === "present";
            });

        nasFabButton.style.background = present ? "#f2c500" : "#222";
        nasFabButton.style.color = present ? "#111" : "white";
        nasFabButton.title = present
            ? "Vidéo déjà présente dans Vidaexo"
            : "Vidéos détectées";
    }

    function checkNasPagePresence(force = false) {
        if (!nasIsTopFrame) return;

        const sourceUrl = getNasSourceUrl();
        const originalFilename = nasInitialFilename({ title: document.title });
        const cacheKey = sourceUrl + "\n" + originalFilename;

        if (!force && nasPagePresenceCacheKey === cacheKey && nasPagePresenceState !== "unknown") {
            updateNasFabPresence();
            return;
        }

        nasPagePresenceCacheKey = cacheKey;
        nasPagePresenceState = "checking";
        updateNasFabPresence();

        chrome.runtime.sendMessage(
            {
                Message: "vidaexoVideoPresence",
                sourceUrl: sourceUrl,
                originalFilename: originalFilename
            },
            function (response) {
                if (chrome.runtime.lastError || !response?.ok) {
                    nasPagePresenceState = "error";
                    updateNasFabPresence();
                    return;
                }

                nasPagePresenceState = response?.data?.present === true
                    ? "present"
                    : "absent";
                updateNasFabPresence();
            }
        );
    }

    function checkNasVideoPresence(video) {
        const sourceUrl = getNasSourceUrl();
        const originalFilename = nasInitialFilename(video);
        const cacheKey = sourceUrl + "\n" + originalFilename;

        if (video.presenceCacheKey === cacheKey && video.presenceState) {
            updateNasFabPresence();
            return;
        }

        video.presenceCacheKey = cacheKey;
        video.presenceState = "checking";
        updateNasFabPresence();

        chrome.runtime.sendMessage(
            {
                Message: "vidaexoVideoPresence",
                sourceUrl: sourceUrl,
                originalFilename: originalFilename
            },
            function (response) {
                if (chrome.runtime.lastError || !response?.ok) {
                    video.presenceState = "error";
                    video.presenceDiagnostic = {
                        error: chrome.runtime.lastError?.message || response?.error || response?.data?.error || "UNKNOWN_ERROR",
                        sentSourceUrl: sourceUrl,
                        sentOriginalFilename: originalFilename
                    };
                    updateNasFabPresence();
                    if (typeof video.refreshPresenceDiagnostic === "function") {
                        video.refreshPresenceDiagnostic();
                    }
                    return;
                }

                video.presenceState = response?.data?.present === true
                    ? "present"
                    : "absent";
                video.presenceDiagnostic = {
                    sentSourceUrl: sourceUrl,
                    sentOriginalFilename: originalFilename,
                    ...(response?.data || {})
                };
                updateNasFabPresence();
                if (typeof video.refreshPresenceDiagnostic === "function") {
                    video.refreshPresenceDiagnostic();
                }
            }
        );
    }

    function getNasSceneVideos() {
        return Array.from(nasVideos.entries())
            .filter(function ([, video]) { return Boolean(video.sceneId); })
            .sort(function (a, b) {
                const aIndex = Number(a[1].sceneIndex ?? nasSceneById(a[1].sceneId)?.indexInFilm);
                const bIndex = Number(b[1].sceneIndex ?? nasSceneById(b[1].sceneId)?.indexInFilm);
                const safeA = Number.isFinite(aIndex) ? aIndex : Number.MAX_SAFE_INTEGER;
                const safeB = Number.isFinite(bIndex) ? bIndex : Number.MAX_SAFE_INTEGER;
                return safeA - safeB || String(a[1].sceneId).localeCompare(String(b[1].sceneId), undefined, { numeric: true });
            });
    }

    function getNasRenderableVideos() {
        const all = Array.from(nasVideos.entries());
        const sceneVideos = getNasSceneVideos();
        if (nasIsHotMoviesDescriptionPage) {
            // Keep both discovery modes available; never mix their send selections.
            return nasPanelView === "legacy"
                ? all.filter(([, video]) => !video.sceneId)
                : sceneVideos;
        }
        return sceneVideos.length > 0 ? sceneVideos : all;
    }

    function nasHotMoviesLoginStatus() {
        if (!nasIsHotMoviesDescriptionPage) return null;
        // A cookie by itself is not evidence that HotMovies accepted the login.
        // Look only at visible site UI; never read or expose cookie values.
        const selectors = [
            'a[href*="logout"]', 'a[href*="signout"]',
            'a[href*="sign-out"]', 'form[action*="logout"]'
        ];
        if (selectors.some(selector => document.querySelector(selector))) {
            return { text: "Connecté (interface HotMovies)", color: "#9ce5ad" };
        }
        const body = document.body;
        if (body && /(?:sign\s*out|log\s*out|déconnexion)/i.test(
            Array.from(document.querySelectorAll("header, nav"))
                .map(element => element.innerText || "").join(" ").slice(0, 5000)
        )) {
            return { text: "Connecté (interface HotMovies)", color: "#9ce5ad" };
        }
        // Do not call this "disconnected": account links and sessions may be
        // rendered dynamically or through another origin.
        return { text: "Connexion non confirmée — vérifier le compte HotMovies", color: "#f6ce83" };
    }

    function getNasSelectedCount() {
        let count = 0;

        for (const [, video] of getNasRenderableVideos()) {
            if (video.includeSelected !== false && video.selected >= 0 && video.variants[video.selected]) {
                count++;
            }
        }

        return count;
    }

    function nasSceneIdFromUrl(value) {
        const match = String(value || "").match(/\/adult-clips\/(\d+)(?:\/|$)/i);
        return match ? match[1] : null;
    }

    function nasSceneById(sceneId) {
        if (!sceneId || !Array.isArray(nasMovieExtractionPlan?.scenes)) {
            return null;
        }

        return nasMovieExtractionPlan.scenes.find(function (scene) {
            return String(scene.sceneId || "") === String(sceneId);
        }) || null;
    }

    function nasCreateSceneFrames() {
        if (!nasIsHotMoviesDescriptionPage || !Array.isArray(nasMovieExtractionPlan?.scenes)) {
            return;
        }

        // Le lecteur film global ne sert plus une fois que nous avons les scènes.
        const movieFrame = document.getElementById("catcatch-hotmovies-player");
        if (movieFrame) {
            try { movieFrame.remove(); } catch (_) {}
        }

        nasMovieExtractionPlan.scenes.forEach(function (scene) {
            const sceneId = String(scene.sceneId || "").trim();
            const sceneSourceUrl = String(scene.sceneSourceUrl || "").trim();

            if (!sceneId) {
                nasAddTrace("Scène ignorée", { index: scene.indexInFilm, raison: "identifiant absent", url: sceneSourceUrl });
                return;
            }
            if (!sceneSourceUrl) {
                nasAddTrace("Scène ignorée", { index: scene.indexInFilm, scène: sceneId, raison: "URL absente" });
                return;
            }
            if (nasSceneFrames.has(sceneId)) {
                nasAddTrace("Scène ignorée", { index: scene.indexInFilm, scène: sceneId, raison: "doublon" });
                return;
            }

            let playerUrl;
            try {
                playerUrl = new URL(sceneSourceUrl, location.href);
            } catch (error) {
                nasAddTrace("URL de scène invalide", { index: scene.indexInFilm, scène: sceneId, url: sceneSourceUrl, error: String(error) });
                return;
            }

            playerUrl.searchParams.set("viewpart", "videoplayer");

            const iframe = document.createElement("iframe");
            iframe.id = "catcatch-hotmovies-scene-" + sceneId;
            iframe.src = playerUrl.href;
            iframe.dataset.sceneId = sceneId;

            Object.assign(iframe.style, {
                position: "fixed",
                width: "1px",
                height: "1px",
                left: "-10000px",
                top: "-10000px",
                opacity: "0",
                pointerEvents: "none",
                border: "0"
            });

            const frameState = {
                sceneId: sceneId,
                index: scene.indexInFilm,
                url: playerUrl.href,
                createdAt: Date.now(),
                loadSeen: false,
                extensionReady: false,
                mediaSeen: false,
                sceneStreamReady: false
            };
            nasSceneFrameStatus.set(sceneId, frameState);
            iframe.addEventListener("load", function () {
                frameState.loadSeen = true;
                nasAddTrace("Événement load de l’iframe", {
                    scène: sceneId,
                    index: scene.indexInFilm,
                    duréeMs: Date.now() - frameState.createdAt,
                    url: playerUrl.href
                });
            });
            iframe.addEventListener("error", function () {
                nasAddTrace("Erreur de chargement iframe", {
                    scène: sceneId,
                    index: scene.indexInFilm,
                    url: playerUrl.href
                });
            });
            setTimeout(function () {
                if (!frameState.sceneStreamReady) {
                    nasAddTrace("Aucun flux exploitable après 15 s", {
                        scène: sceneId,
                        index: scene.indexInFilm,
                        iframeLoad: frameState.loadSeen ? "oui" : "non",
                        scriptCatCatch: frameState.extensionReady ? "oui" : "non",
                        médiaReçu: frameState.mediaSeen ? "oui" : "non",
                        url: playerUrl.href
                    });
                }
            }, 15000);

            nasSceneFrames.set(sceneId, iframe);
            document.documentElement.appendChild(iframe);
            nasAddTrace("Lecteur de scène créé", {
                scène: sceneId,
                index: scene.indexInFilm,
                url: playerUrl.href
            });
        });
    }

    function loadNasMovieExtractionPlan() {
        if (!nasIsHotMoviesDescriptionPage || nasMovieExtractionLoading || nasMovieExtractionPlan) {
            return;
        }

        nasMovieExtractionLoading = true;
        nasAddTrace("Plan de scènes demandé", {
            url: getNasSourceUrl()
        });

        chrome.runtime.sendMessage(
            {
                Message: "vidaexoMovieExtractionPlan",
                sourceUrl: getNasSourceUrl(),
                html: document.documentElement.outerHTML
            },
            function (response) {
                nasMovieExtractionLoading = false;
                nasMovieExtractionAttempts++;

                const runtimeError = chrome.runtime.lastError?.message || null;
                const requestOk = !runtimeError && response?.ok && response?.data?.ok;
                const candidatePlan = requestOk ? response.data : null;
                const candidateScenes = Array.isArray(candidatePlan?.scenes)
                    ? candidatePlan.scenes
                    : [];

                if (candidateScenes.length > 0) {
                    nasMovieExtractionPlan = candidatePlan;
                    nasMovieExtractionError = null;
                    nasAddTrace("Plan de scènes reçu", {
                        scènes: candidateScenes.length,
                        détails: candidateScenes.map(function (scene) {
                            return (scene.indexInFilm ?? "?") + ":" + (scene.sceneId || "sans-id") + ":" + (scene.sceneSourceUrl || "sans-url");
                        }).join(" | ")
                    });
                    nasCreateSceneFrames();
                } else {
                    nasMovieExtractionError = runtimeError
                        || response?.data?.error
                        || response?.error
                        || (requestOk ? "Aucune scène trouvée dans la page" : "Vidaexo ne répond pas");
                    nasAddTrace("Plan de scènes absent", {
                        erreur: nasMovieExtractionError,
                        tentative: nasMovieExtractionAttempts
                    });

                    // HotMovies peut finir de construire la liste des scènes après
                    // l'ouverture du panneau. Réessayer sur le DOM courant.
                    if (nasIsHotMoviesDescriptionPage && !nasMovieExtractionPlan && nasMovieExtractionAttempts < 6) {
                        setTimeout(function () {
                            if (!nasMovieExtractionLoading && !nasMovieExtractionPlan) {
                                loadNasMovieExtractionPlan();
                                if (nasPanel) {
                                    renderNasPanel();
                                }
                            }
                        }, 1500);
                    }
                }

                updateNasFabCount();

                if (nasPanel) {
                    renderNasPanel();
                }
            }
        );
    }

    function renderNasPanel() {
        if (!nasPanel) {
            return;
        }

        nasPanel.innerHTML = "";

        const header = document.createElement("div");
        header.style.position = "sticky";
        header.style.top = "0";
        header.style.zIndex = "2";
        header.style.background = "#111";
        header.style.padding = "12px";
        header.style.display = "flex";
        header.style.justifyContent = "space-between";
        header.style.alignItems = "center";

        const heading = document.createElement("div");
        heading.textContent = nasMovieExtractionLoading
            ? "Vidéos détectées • recherche des scènes…"
            : nasMovieExtractionError
                ? "Vidéos détectées • plan scènes indisponible"
                : "Vidéos détectées";
        heading.style.fontSize = "18px";
        heading.style.fontWeight = "bold";

        if (nasIsHotMoviesDescriptionPage && !nasMovieExtractionPlan && !nasMovieExtractionLoading) {
            loadNasMovieExtractionPlan();
        }

        const send = document.createElement("button");
        send.id = "catcatch-nas-send-button";
        const renderableVideos = getNasRenderableVideos();
        const sceneStreamsReady = getNasSceneVideos().length;
        const sceneMode = nasIsHotMoviesDescriptionPage && nasPanelView === "scenes";
        const waitingForPlan = sceneMode && !nasMovieExtractionPlan;
        const waitingForSceneStreams = sceneMode &&
            Boolean(nasMovieExtractionPlan?.scenes?.length) && sceneStreamsReady === 0;
        send.textContent = waitingForPlan
            ? (nasMovieExtractionLoading ? "Recherche des scènes…" : "Réessayer le plan scènes")
            : waitingForSceneStreams
                ? "Flux de scènes en attente…"
                : "SEND " + getNasSelectedCount() + "/" + renderableVideos.length;
        send.disabled = (waitingForPlan && nasMovieExtractionLoading) || waitingForSceneStreams;
        send.style.border = "0";
        send.style.borderRadius = "10px";
        send.style.padding = "9px 14px";
        send.style.fontWeight = "bold";
        send.style.fontSize = "14px";
        send.style.cursor = "pointer";

        send.addEventListener("click", async function () {
            if (send.disabled) {
                return;
            }

            if (sceneMode && !nasMovieExtractionPlan) {
                nasMovieExtractionAttempts = 0;
                nasMovieExtractionError = null;
                loadNasMovieExtractionPlan();
                renderNasPanel();
                return;
            }

            // Never dispatch preview streams when the hidden full-player page failed.
            // Re-evaluate on every click, allowing the user to retry after it loads.
            const playerStatus = sceneMode ? nasHotMoviesFullPlayerStatus() : { ok: true };
            if (!playerStatus.ok) {
                send.textContent = "✕ LECTEUR — " + playerStatus.error;
                send.title = playerStatus.error;
                send.style.maxWidth = "340px";
                send.style.whiteSpace = "normal";
                return;
            }

            if (sceneMode) {
                const suspect = getNasRenderableVideos()
                    .map(([, video]) => video)
                    .find(video =>
                    video.includeSelected !== false &&
                    video.selected >= 0 &&
                    video.variants[video.selected] &&
                    Number.isFinite(Number(video.duration)) &&
                    Number(video.duration) > 0 &&
                    Number(video.duration) < 90
                );
                if (suspect) {
                    send.textContent = "✕ APERCU — flux trop court (" +
                        nasFormatDuration(suspect.duration) + ")";
                    send.title = "Flux HLS de moins de 90 secondes : envoi bloque pour eviter une bande-annonce.";
                    send.style.maxWidth = "340px";
                    send.style.whiteSpace = "normal";
                    return;
                }
            }

            send.disabled = true;
            send.textContent = "ENVOI…";
            nasAddTrace("Envoi demandé", {
                vidéos: getNasSelectedCount(),
                scène: getNasSceneVideos().length > 0 ? "oui" : "non"
            });

            let success = 0;
            let skipped = 0;
            let errors = 0;
            let firstError = null;

            const coverUrl = nasExtractHotMoviesCoverUrl();
            const coverBase64 = await nasDownloadCoverBase64(coverUrl);
            const sendTasks = [];

            for (const [, video] of getNasRenderableVideos()) {
                if (video.includeSelected === false) continue;
                const variant = video.variants[video.selected];

                if (!variant) {
                    continue;
                }

                sendTasks.push(function () {
                    return new Promise(function (resolve) {
                        const baseName = String(video.title || document.title || "video").trim() || "video";
                        const initialName = /\.[A-Za-z0-9]{2,5}$/.test(baseName)
                            ? baseName
                            : baseName + ".mp4";

                        const message = {
                            Message: "nasSendToServer",
                            data: {
                                url: variant.url,
                                referer: video.referer || "",
                                cookie: video.cookie || "",
                                userAgent: navigator.userAgent,
                                title: video.title || "Vidéo",
                                filename: initialName,
                                duration: video.duration || null,
                            }
                        };

                        if (video.sceneId && video.scene) {
                            message.sceneNamingRequest = {
                                filmTitle: nasMovieExtractionPlan?.title || document.title || "film",
                                filmSourceUrl: getNasSourceUrl(),
                                sceneSourceUrl: video.scene.sceneSourceUrl || "",
                                sceneId: video.scene.sceneId || video.sceneId || "",
                                sceneIndex: video.scene.indexInFilm || video.sceneIndex || 0,
                                sceneCount: Array.isArray(nasMovieExtractionPlan?.scenes)
                                    ? nasMovieExtractionPlan.scenes.length
                                    : 0,
                                actressNames: video.scene.actressNames || [],
                                subjectNames: video.scene.subjectNames || [],
                                initialName: initialName,
                                coverUrl: coverUrl,
                                coverBase64: coverBase64
                            };
                        } else {
                            message.namingRequest = {
                                html: document.documentElement.outerHTML,
                                initialName: initialName,
                                sourceUrl: getNasSourceUrl(),
                                coverUrl: coverUrl,
                                coverBase64: coverBase64
                            };
                        }

                        chrome.runtime.sendMessage(
                            message,
                            function (response) {
                                if (chrome.runtime.lastError || !response?.ok) {
                                    errors++;

                                    if (!firstError) {
                                        if (chrome.runtime.lastError) {
                                            firstError = {
                                                stage: "EXTENSION",
                                                status: 0,
                                                error: chrome.runtime.lastError.message || "NO_RESPONSE"
                                            };
                                        } else {
                                            firstError = {
                                                stage: response?.stage || "UNKNOWN",
                                                status: response?.status ?? 0,
                                                error: response?.error || "UNKNOWN_ERROR"
                                            };
                                        }
                                    }
                                } else if (response.skipped === true) {
                                    skipped++;
                                } else {
                                    success++;
                                }

                                resolve();
                            }
                        );
                    });
                });
            }

            if (sendTasks.length === 0) {
                send.textContent = "Aucune vidéo sélectionnée";
                send.disabled = false;
                return;
            }

            let completedTasks = 0;
            send.textContent = "ENVOI 0/" + sendTasks.length;
            let nextTask = 0;
            await Promise.all(Array.from({ length: Math.min(3, sendTasks.length) }, async function () {
                while (nextTask < sendTasks.length) {
                    const task = sendTasks[nextTask++];
                    await task();
                    completedTasks++;
                    send.textContent = "ENVOI " + completedTasks + "/" + sendTasks.length;
                }
            }));

            if (errors === 0 && (success > 0 || skipped > 0)) {
                send.textContent = "✓ ENVOYÉ " + success +
                    (skipped ? " · IGNORÉ " + skipped : "");

                setTimeout(function () {
                    if (nasPanel) {
                        nasPanel.remove();
                        nasPanel = null;
                    }
                }, 500);

            } else if (success > 0 || skipped > 0) {
                send.textContent = "✓ " + success +
                    (skipped ? " · IGNORÉ " + skipped : "") +
                    " / ✕ " + errors;
                send.disabled = false;

            } else {
                const stage = String(firstError?.stage || "ERREUR");
                const status = Number(firstError?.status || 0);
                const detail = String(firstError?.error || "").trim();

                const compactDetail = detail
                    .replace(/^TypeError:\s*/i, "")
                    .replace(/^Error:\s*/i, "")
                    .slice(0, 80);

                send.textContent =
                    "✕ " + stage +
                    (status ? " " + status : "") +
                    (compactDetail ? " — " + compactDetail : "");
                send.title = detail;
                send.style.maxWidth = "320px";
                send.style.whiteSpace = "normal";
                send.disabled = false;
            }
        });

        const actions = document.createElement("div");
        actions.style.display = "flex";
        actions.style.gap = "8px";
        actions.style.alignItems = "center";

        const favorite = document.createElement("button");
        favorite.textContent = "★ FAVORI";
        favorite.style.border = "1px solid #555";
        favorite.style.borderRadius = "10px";
        favorite.style.padding = "9px 12px";
        favorite.style.background = "#1b1b1b";
        favorite.style.color = "white";
        favorite.style.fontWeight = "bold";
        favorite.style.fontSize = "13px";
        favorite.style.cursor = "pointer";

        favorite.addEventListener("click", function () {
            favorite.disabled = true;
            favorite.textContent = "OUVERTURE…";

            chrome.runtime.sendMessage(
                {
                    Message: "newTabAddFavorite",
                    url: location.href,
                    title: document.title || location.href
                },
                function (response) {
                    if (chrome.runtime.lastError || !response?.ok) {
                        favorite.textContent = "✕ ERREUR";
                        favorite.disabled = false;
                        return;
                    }

                    favorite.textContent = "✓ FAVORI";
                    setTimeout(function () {
                        favorite.textContent = "★ FAVORI";
                        favorite.disabled = false;
                    }, 1200);
                }
            );
        });

        actions.appendChild(favorite);
        actions.appendChild(send);

        header.appendChild(heading);
        header.appendChild(actions);
        nasPanel.appendChild(header);

        if (nasIsHotMoviesDescriptionPage) {
            const tabs = document.createElement("div");
            tabs.style.display = "flex";
            tabs.style.gap = "8px";
            tabs.style.padding = "0 12px 8px";
            for (const [view, label] of [
                ["scenes", "Scènes (Vidaexo)"],
                ["legacy", "Vidéos détectées (ancien mode)"]
            ]) {
                const button = document.createElement("button");
                button.type = "button";
                button.textContent = label;
                button.style.padding = "7px 10px";
                button.style.borderRadius = "8px";
                button.style.border = "1px solid #555";
                button.style.color = "#fff";
                button.style.background = nasPanelView === view ? "#38586e" : "#252525";
                button.addEventListener("click", () => {
                    nasPanelView = view;
                    renderNasPanel();
                });
                tabs.appendChild(button);
            }
            nasPanel.appendChild(tabs);

            const login = nasHotMoviesLoginStatus();
            const status = document.createElement("div");
            status.style.padding = "0 12px 10px";
            status.style.fontSize = "12px";
            status.style.color = login.color;
            status.textContent = "HotMovies : " + login.text;
            nasPanel.appendChild(status);
        }

        if (nasIsHotMoviesDescriptionPage && (nasMovieExtractionLoading || nasMovieExtractionError)) {
            const diagnostic = document.createElement("div");
            diagnostic.className = "nas-plan-diagnostic";
            diagnostic.style.padding = "0 12px 10px";
            diagnostic.style.fontSize = "12px";
            diagnostic.style.color = nasMovieExtractionError ? "#ff9b9b" : "#aaa";
            diagnostic.textContent = nasMovieExtractionLoading
                ? "Plan Vidaexo : chargement…"
                : "Plan Vidaexo : " + nasMovieExtractionError;
            nasPanel.appendChild(diagnostic);
        }

        const sceneVideos = getNasSceneVideos();
        if (nasIsHotMoviesDescriptionPage && nasPanelView === "legacy") {
            for (const [key, video] of getNasRenderableVideos()) {
                nasPanel.appendChild(createNasVideoCard(key, video));
            }
            if (!getNasRenderableVideos().length) {
                const empty = document.createElement("div");
                empty.style.padding = "12px";
                empty.textContent = "Aucun média détecté par l'ancien mode.";
                nasPanel.appendChild(empty);
            }
        } else if (sceneVideos.length > 0) {
            nasPanel.appendChild(createNasSceneSelector(sceneVideos));
        } else if (nasIsHotMoviesDescriptionPage) {
            const waiting = document.createElement("div");
            waiting.style.padding = "12px";
            waiting.style.color = "#bbb";
            waiting.textContent = nasMovieExtractionError
                ? "Scènes indisponibles : " + nasMovieExtractionError
                : "Recherche des scènes et de leurs flux HLS…";
            nasPanel.appendChild(waiting);
        } else {
            for (const [key, video] of getNasRenderableVideos()) {
                nasPanel.appendChild(createNasVideoCard(key, video));
            }
        }
    }

    function createNasSceneSelector(sceneVideos) {
        const section = document.createElement("div");
        section.style.margin = "0 12px 12px";
        section.style.padding = "10px";
        section.style.background = "#222";
        section.style.borderRadius = "10px";

        const toolbar = document.createElement("label");
        toolbar.style.display = "flex";
        toolbar.style.alignItems = "center";
        toolbar.style.gap = "8px";
        toolbar.style.padding = "2px 2px 9px";
        toolbar.style.fontWeight = "bold";
        toolbar.style.color = "white";

        const selectAll = document.createElement("input");
        selectAll.type = "checkbox";
        selectAll.checked = sceneVideos.every(([, video]) => video.includeSelected !== false);
        selectAll.addEventListener("change", function () {
            sceneVideos.forEach(([, video]) => { video.includeSelected = selectAll.checked; });
            renderNasPanel();
        });

        const selectAllText = document.createElement("span");
        selectAllText.textContent = "Tout sélectionner (" + sceneVideos.length + " scènes)";
        toolbar.appendChild(selectAll);
        toolbar.appendChild(selectAllText);
        section.appendChild(toolbar);

        const grid = document.createElement("div");
        grid.style.display = "grid";
        grid.style.gridTemplateColumns = "repeat(auto-fit, minmax(220px, 1fr))";
        grid.style.gap = "2px 12px";
        grid.style.maxHeight = "45vh";
        grid.style.overflowY = "auto";

        sceneVideos.forEach(function ([, video], ordinal) {
            const row = document.createElement("div");
            row.style.display = "grid";
            row.style.gridTemplateColumns = "minmax(0, 1fr) auto";
            row.style.alignItems = "center";
            row.style.gap = "6px";
            row.style.minWidth = "0";
            row.style.padding = "3px 2px";
            row.style.borderBottom = "1px solid #393939";

            const label = document.createElement("label");
            label.style.display = "flex";
            label.style.alignItems = "center";
            label.style.gap = "6px";
            label.style.minWidth = "0";
            label.style.color = "white";

            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = video.includeSelected !== false;
            checkbox.addEventListener("change", function () {
                video.includeSelected = checkbox.checked;
                renderNasPanel();
            });

            const sceneNumber = Number(video.sceneIndex ?? video.scene?.indexInFilm) || ordinal + 1;
            const title = document.createElement("span");
            title.textContent = sceneNumber + ". " + (video.title || "Scène");
            title.title = title.textContent;
            title.style.whiteSpace = "nowrap";
            title.style.overflow = "hidden";
            title.style.textOverflow = "ellipsis";
            title.style.fontSize = "12px";

            const details = document.createElement("span");
            details.style.fontSize = "11px";
            details.style.color = "#bbb";
            details.style.whiteSpace = "normal";
            const scene = video.scene || nasSceneById(video.sceneId) || {};
            const localNames = Array.isArray(scene.localActressNames) ? scene.localActressNames : [];
            const duration = String(scene.durationText || "").trim() ||
                nasFormatDuration(video.duration);
            details.textContent = [localNames.join(", "), duration]
                .filter(Boolean).join(" · ");
            const description = document.createElement("span");
            description.style.display = "flex";
            description.style.flexDirection = "column";
            description.style.minWidth = "0";
            description.appendChild(title);
            if (details.textContent) description.appendChild(details);
            label.appendChild(checkbox);
            label.appendChild(description);
            row.appendChild(label);

            const quality = document.createElement("select");
            quality.style.maxWidth = "86px";
            quality.style.fontSize = "11px";
            quality.style.background = "#111";
            quality.style.color = "white";
            quality.style.border = "1px solid #555";
            quality.style.borderRadius = "5px";
            video.variants.forEach(function (variant, index) {
                const option = document.createElement("option");
                const resolution = String(variant.resolution || "?");
                const height = resolution.includes("x") ? resolution.split("x")[1] + "p" : resolution;
                option.value = String(index);
                option.textContent = height;
                option.selected = video.selected === index;
                quality.appendChild(option);
            });
            quality.disabled = video.variants.length === 0;
            quality.addEventListener("change", function () {
                video.selected = Number(quality.value);
                renderNasPanel();
            });
            row.appendChild(quality);
            grid.appendChild(row);
        });

        section.appendChild(grid);
        return section;
    }

    function nasFormatDuration(seconds) {
        if (!seconds) return "";

        seconds = Math.round(seconds);

        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;

        if (h > 0) {
            return String(h).padStart(2, "0") + ":" +
                String(m).padStart(2, "0") + ":" +
                String(s).padStart(2, "0");
        }

        return String(m).padStart(2, "0") + ":" +
            String(s).padStart(2, "0");
    }

    function nasFormatSize(bytes) {
        if (!bytes) return "";

        if (bytes >= 1073741824) {
            return (bytes / 1073741824).toFixed(1) + " Go";
        }

        if (bytes >= 1048576) {
            return Math.round(bytes / 1048576) + " Mo";
        }

        return Math.round(bytes / 1024) + " Ko";
    }

    function applyNasDefaultSelections() {
        for (const video of nasVideos.values()) {
            video.includeSelected ??= true;
            const index360 = video.variants.findIndex(function (variant) {
                const resolution = String(variant.resolution || "");
                const match = resolution.match(/x(\d+)$/);
                return match && Number(match[1]) === 360;
            });

            // Pour les scènes identifiées, sélectionner automatiquement 360p.
            // Pour l'ancien mode à vidéo unique, conserver le comportement existant.
            if (video.sceneId || nasVideos.size === 1) {
                video.selected = index360 >= 0 ? index360 : (video.variants.length > 0 ? 0 : -1);
            } else {
                video.selected = -1;
            }
        }
    }

    function createNasVideoCard(key, video) {
        const card = document.createElement("div");
        card.style.margin = "0 12px 12px";
        card.style.padding = "12px";
        card.style.background = "#222";
        card.style.borderRadius = "12px";

        const titleLine = document.createElement("div");
        titleLine.style.display = "flex";
        titleLine.style.alignItems = "center";
        titleLine.style.gap = "8px";
        titleLine.style.marginBottom = "5px";

        const title = document.createElement("div");
        title.textContent = video.title + (video.duration ? "   •   " + nasFormatDuration(video.duration) : "");
        title.style.fontWeight = "bold";
        title.style.flex = "1";

        const badge = document.createElement("span");
        badge.textContent = video.type;
        badge.style.fontSize = "11px";
        badge.style.padding = "3px 7px";
        badge.style.borderRadius = "8px";
        badge.style.background = "#444";

        const diagnosticButton = document.createElement("button");
        diagnosticButton.type = "button";
        diagnosticButton.textContent = "DIAG";
        diagnosticButton.style.border = "1px solid #555";
        diagnosticButton.style.borderRadius = "7px";
        diagnosticButton.style.padding = "3px 6px";
        diagnosticButton.style.background = "#191919";
        diagnosticButton.style.color = "#ddd";
        diagnosticButton.style.fontSize = "10px";
        diagnosticButton.style.cursor = "pointer";

        const diagnosticPanel = document.createElement("pre");
        diagnosticPanel.style.display = video.presenceDiagnosticOpen ? "block" : "none";
        diagnosticPanel.style.margin = "8px 0";
        diagnosticPanel.style.padding = "9px";
        diagnosticPanel.style.background = "#0d0d0d";
        diagnosticPanel.style.border = "1px solid #444";
        diagnosticPanel.style.borderRadius = "8px";
        diagnosticPanel.style.color = "#d7f7ff";
        diagnosticPanel.style.fontSize = "11px";
        diagnosticPanel.style.lineHeight = "1.35";
        diagnosticPanel.style.whiteSpace = "pre-wrap";
        diagnosticPanel.style.wordBreak = "break-word";
        diagnosticPanel.style.maxHeight = "230px";
        diagnosticPanel.style.overflow = "auto";

        function diagnosticText() {
            const d = video.presenceDiagnostic;
            if (!d) {
                return [
                    "CatCatch URL: " + getNasSourceUrl(),
                    "CatCatch nom: " + nasInitialFilename(video),
                    "",
                    "Vidaexo: vérification en cours…"
                ].join("\n");
            }

            const lines = [
                "CATCATCH",
                "URL envoyée: " + (d.sentSourceUrl || ""),
                "Nom envoyé: " + (d.sentOriginalFilename || ""),
                "",
                "VIDAEXO",
                "present: " + String(d.present ?? false),
                "URL reçue: " + (d.requestedSourceUrl || ""),
                "URL normalisée: " + (d.normalizedRequestedSourceUrl || ""),
                "Nom reçu: " + (d.requestedOriginalFilename || ""),
                "Nom normalisé: " + (d.normalizedRequestedOriginalFilename || ""),
                "Clé depuis URL: " + (d.requestedUrlTitleKey || ""),
                "Clé depuis nom: " + (d.requestedFilenameTitleKey || ""),
                "Clé utilisée: " + (d.requestedTitleKey || "")
            ];

            const sameSource = Array.isArray(d.sameSourceCandidates) ? d.sameSourceCandidates : [];
            const sameName = Array.isArray(d.sameFilenameCandidates) ? d.sameFilenameCandidates : [];
            const looseTitle = Array.isArray(d.looseTitleCandidates) ? d.looseTitleCandidates : [];
            const matches = Array.isArray(d.matches) ? d.matches : [];

            lines.push("", "VIDEORECORDS CHARGÉS: " + String(d.recordCount ?? "?"));
            lines.push("", "CANDIDATS TITRE APPROCHANT: " + looseTitle.length);
            looseTitle.forEach((item, index) => {
                lines.push(
                    "  [" + (index + 1) + "] " + (item.currentFilename || item.originalFilename || ""),
                    "      clé nom=" + (item.filenameTitleKey || ""),
                    "      originalFilename=" + (item.originalFilename || ""),
                    "      sourceUrl=" + (item.sourceUrl || ""),
                    "      nasPath=" + (item.nasPath || "")
                );
            });

            lines.push("", "MATCH COMPLET: " + matches.length);
            matches.forEach((item, index) => {
                lines.push(
                    "  [" + (index + 1) + "] " + (item.currentFilename || item.originalFilename || ""),
                    "      clé nom=" + (item.filenameTitleKey || ""),
                    "      clé URL=" + (item.sourceTitleKey || ""),
                    "      sourceUrl=" + (item.sourceUrl || ""),
                    "      nasPath=" + (item.nasPath || "")
                );
            });

            lines.push("", "MÊME URL SEULEMENT: " + sameSource.length);
            sameSource.forEach((item, index) => {
                lines.push(
                    "  [" + (index + 1) + "] " + (item.currentFilename || item.originalFilename || ""),
                    "      originalFilename=" + (item.originalFilename || ""),
                    "      sourceUrl=" + (item.sourceUrl || "")
                );
            });

            lines.push("", "MÊME NOM SEULEMENT: " + sameName.length);
            sameName.forEach((item, index) => {
                lines.push(
                    "  [" + (index + 1) + "] " + (item.currentFilename || item.originalFilename || ""),
                    "      sourceUrl=" + (item.sourceUrl || ""),
                    "      nasPath=" + (item.nasPath || "")
                );
            });

            if (d.error) {
                lines.push("", "ERREUR: " + d.error);
            }

            return lines.join("\n");
        }

        video.refreshPresenceDiagnostic = function () {
            diagnosticPanel.textContent = diagnosticText();
        };
        video.refreshPresenceDiagnostic();

        diagnosticButton.addEventListener("click", function () {
            video.presenceDiagnosticOpen = !video.presenceDiagnosticOpen;
            diagnosticPanel.style.display = video.presenceDiagnosticOpen ? "block" : "none";
            video.refreshPresenceDiagnostic();
        });

        checkNasVideoPresence(video);

        titleLine.appendChild(title);
        titleLine.appendChild(diagnosticButton);
        titleLine.appendChild(badge);
        card.appendChild(titleLine);
        card.appendChild(diagnosticPanel);

        const noDownloadLabel = document.createElement("label");
        noDownloadLabel.style.display = "flex";
        noDownloadLabel.style.alignItems = "center";
        noDownloadLabel.style.gap = "6px";
        noDownloadLabel.style.padding = "3px 2px";
        noDownloadLabel.style.color = "white";

        const noDownloadRadio = document.createElement("input");
        noDownloadRadio.type = "radio";
        noDownloadRadio.name = "nas-video-" + key;
        noDownloadRadio.checked = video.selected === -1;
        noDownloadRadio.style.margin = "0";

        noDownloadRadio.addEventListener("change", function () {
            video.selected = -1;
            renderNasPanel();
        });

        const noDownloadText = document.createElement("span");
        noDownloadText.textContent = "Ne pas télécharger";
        noDownloadText.style.fontSize = "14px";

        noDownloadLabel.appendChild(noDownloadRadio);
        noDownloadLabel.appendChild(noDownloadText);
        card.appendChild(noDownloadLabel);

        video.variants.forEach((variant, index) => {
            const label = document.createElement("label");
            label.style.display = "flex";
            label.style.alignItems = "center";
            label.style.gap = "6px";
            label.style.padding = "3px 2px";
            label.style.color = "white";
            label.style.lineHeight = "1.2";

            const radio = document.createElement("input");
            radio.style.margin = "0";
            radio.type = "radio";
            radio.name = "nas-video-" + key;
            radio.checked = video.selected === index;

            radio.addEventListener("change", function () {
                video.selected = index;
                renderNasPanel();
            });

            const resolution = document.createElement("span");
            resolution.style.color = "white";
            resolution.style.fontSize = "14px";

            let text = variant.resolution || "?";

            if (variant.resolution && variant.resolution.includes("x")) {
                text = variant.resolution.split("x")[1] + "p";
            }

            if (variant.estimatedSize) {
                text += "  •  ~" + nasFormatSize(variant.estimatedSize);
            }

            resolution.textContent = text;

            label.appendChild(radio);
            label.appendChild(resolution);
            card.appendChild(label);
        });

        return card;
    }

    function createNasFab() {
        if (nasFabHost) return;

        nasFabHost = document.createElement("div");
        nasFabHost.id = "catcatch-nas-fab-host";

        Object.assign(nasFabHost.style, {
            position: "fixed",
            right: "18px",
            bottom: "90px",
            zIndex: "2147483647",
            display: "none"
        });

        const shadow = nasFabHost.attachShadow({ mode: "open" });

        shadow.innerHTML = `
            <style>
                .fab-wrap {
                    position: relative;
                    width: 58px;
                    height: 58px;
                }

                button {
                    all: initial;
                    box-sizing: border-box;
                    width: 58px;
                    height: 58px;
                    border-radius: 50%;
                    background: #222;
                    color: white;
                    font-family: system-ui, sans-serif;
                    font-size: 27px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    box-shadow: 0 3px 12px rgba(0,0,0,.45);
                    position: relative;
                    user-select: none;
                    -webkit-user-select: none;
                    -webkit-touch-callout: none;
                    touch-action: none;
                }

                button:active {
                    transform: scale(.94);
                }

                .gesture-layer {
                    position: absolute;
                    inset: 0;
                    z-index: 10;
                    border-radius: 50%;
                    background: transparent;
                    touch-action: none;
                    -webkit-user-select: none;
                    user-select: none;
                    -webkit-touch-callout: none;
                }

                .badge {
                    position: absolute;
                    top: -4px;
                    right: -4px;
                    min-width: 20px;
                    height: 20px;
                    padding: 0 4px;
                    border-radius: 10px;
                    background: #d32f2f;
                    color: white;
                    font-size: 12px;
                    font-family: system-ui, sans-serif;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
            </style>

            <div class="fab-wrap">
                <button type="button" title="Vidéos détectées">
                    🎬
                    <span class="badge">1</span>
                </button>
                <div class="gesture-layer" aria-hidden="true"></div>
            </div>
        `;

        nasFabButton = shadow.querySelector("button");
        nasFabBadge = shadow.querySelector(".badge");
        const nasFabGestureLayer = shadow.querySelector(".gesture-layer");

        let nasLongPressTimer = null;
        let nasLongPressTriggered = false;
        let nasTouchActive = false;

        function nasStopGestureEvent(event) {
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
        }

        function nasStartLongPress() {
            nasLongPressTriggered = false;
            clearTimeout(nasLongPressTimer);

            nasLongPressTimer = setTimeout(function () {
                nasLongPressTriggered = true;

                chrome.runtime.sendMessage({
                    Message: "nasOpenStatus"
                });
            }, 700);
        }

        function nasEndLongPress() {
            clearTimeout(nasLongPressTimer);
            nasLongPressTimer = null;
        }

        nasFabGestureLayer.addEventListener("touchstart", function (event) {
            nasStopGestureEvent(event);
            nasTouchActive = true;
            nasStartLongPress();
        }, { capture: true, passive: false });

        nasFabGestureLayer.addEventListener("touchend", function (event) {
            nasStopGestureEvent(event);
            nasEndLongPress();
            const wasLongPress = nasLongPressTriggered;
            nasLongPressTriggered = false;
            nasTouchActive = false;
            if (!wasLongPress) toggleNasPanel();
        }, { capture: true, passive: false });

        nasFabGestureLayer.addEventListener("touchcancel", function (event) {
            nasStopGestureEvent(event);
            nasEndLongPress();
            nasLongPressTriggered = false;
            nasTouchActive = false;
        }, { capture: true, passive: false });

        nasFabGestureLayer.addEventListener("pointerdown", function (event) {
            if (event.pointerType === "touch" || nasTouchActive) return;
            nasStopGestureEvent(event);
            nasStartLongPress();
            try { nasFabGestureLayer.setPointerCapture(event.pointerId); } catch (_) {}
        });

        nasFabGestureLayer.addEventListener("pointerup", function (event) {
            if (event.pointerType === "touch" || nasTouchActive) return;
            nasStopGestureEvent(event);
            nasEndLongPress();
            const wasLongPress = nasLongPressTriggered;
            nasLongPressTriggered = false;
            try {
                if (nasFabGestureLayer.hasPointerCapture(event.pointerId)) {
                    nasFabGestureLayer.releasePointerCapture(event.pointerId);
                }
            } catch (_) {}
            if (!wasLongPress) toggleNasPanel();
        });

        nasFabGestureLayer.addEventListener("pointercancel", function (event) {
            if (event.pointerType === "touch" || nasTouchActive) return;
            nasStopGestureEvent(event);
            nasEndLongPress();
            nasLongPressTriggered = false;
        });

        nasFabGestureLayer.addEventListener("contextmenu", function (event) {
            nasStopGestureEvent(event);
        }, { capture: true });

        nasFabGestureLayer.addEventListener("click", function (event) {
            nasStopGestureEvent(event);
        }, { capture: true });

        document.documentElement.appendChild(nasFabHost);
    }

    function prepareNasFab() {
        if (document.documentElement) {
            createNasFab();
            return;
        }

        const observer = new MutationObserver(() => {
            if (!document.documentElement) return;
            observer.disconnect();
            createNasFab();
        });

        observer.observe(document, {
            childList: true,
            subtree: true
        });
    }

    function resetNasPage() {
        nasMedia.clear();
        nasVideos.clear();
        for (const frame of nasSceneFrames.values()) {
            try { frame.remove(); } catch (_) {}
        }
        nasSceneFrames.clear();
        nasMovieExtractionPlan = null;
        nasMovieExtractionLoading = false;
        nasPagePresenceState = "unknown";
        nasPagePresenceCacheKey = null;

        if (nasPanel) {
            nasPanel.remove();
            nasPanel = null;
        }

        if (nasFabHost) {
            nasFabHost.style.display = "none";
        }

        if (nasFabBadge) {
            nasFabBadge.textContent = "0";
        }

        if (nasFabButton) {
            nasFabButton.style.background = "#222";
            nasFabButton.style.color = "white";
        }
    }

    function showNasFab(media) {
        createNasFab();

        const key = media.requestId || media.url;
        nasMedia.set(key, media);

        nasFabBadge.textContent = nasMedia.size;
        nasFabHost.style.display = "block";
        checkNasPagePresence();
        updateNasFabPresence();
    }

    chrome.runtime.onMessage.addListener(function (Message, sender, sendResponse) {
        if (chrome.runtime.lastError) { return; }

        if (Message.Message === "nasSceneFrameRegistered") {
            const sceneId = String(Message.sceneId || "");
            const frameState = nasSceneFrameStatus.get(sceneId);
            if (frameState) frameState.extensionReady = true;
            nasAddTrace("Script CatCatch présent dans l’iframe", {
                scène: sceneId,
                frame: Message.frameId,
                connueDansPlan: frameState ? "oui" : "non"
            });
            sendResponse({ ok: true });
            return true;
        }

        if (Message.Message === "nasSceneDiagnostic") {
            const stage = String(Message.stage || "Diagnostic réseau");
            const sendButton = nasPanel?.querySelector("#catcatch-nas-send-button");
            if (sendButton?.disabled) { sendButton.textContent = stage; }
            nasAddTrace(stage, {
                frame: Message.frameId,
                scène: Message.sceneId,
                url: Message.url,
                erreur: Message.error
            });
            return true;
        }

        if (Message.Message === "nasVideoDetected") {
            const sceneId = String(Message.sourceSceneId || "").trim();
            const frameState = nasSceneFrameStatus.get(sceneId);
            if (frameState) frameState.mediaSeen = true;
            nasAddTrace("Média reçu", {
                frame: Message.sourceFrameId,
                scène: sceneId || "sans association",
                type: Message.media?.type,
                url: Message.media?.url
            });
            if (frameState && !String(Message.media?.url || "").toLowerCase().includes("master.m3u8")) {
                nasAddTrace("Média détecté sans playlist maître", {
                    scène: sceneId,
                    type: Message.media?.type,
                    extension: Message.media?.ext,
                    url: Message.media?.url
                });
            }

            if (nasIsTopFrame) {

                // Sur la page descriptive HotMovies,
                // ignorer les médias provenant directement de la page principale.
                if (nasIsHotMoviesDescriptionPage && Message.sourceFrameId === 0) {
                    nasAddTrace("Média ignoré", {
                        raison: "page descriptive / frame 0",
                        url: Message.media?.url
                    });
                    sendResponse("ignored");
                    return true;
                }

                nasAddTrace("Média conservé", {
                    url: Message.media?.url
                });
                showNasFab(Message.media);
            }

            sendResponse("ok");
            return true;
        }

        if (Message.Message === "nasResetPage") {
            if (nasIsTopFrame) {
                resetNasPage();
            }

            sendResponse("ok");
            return true;
        }

        // 获取页面视频对象
        if (Message.Message == "getVideoState") {
            let videoObj = [];
            let videoSrc = [];
            document.querySelectorAll("video, audio").forEach(function (video) {
                if (video.currentSrc != "" && video.currentSrc != undefined) {
                    videoObj.push(video);
                    videoSrc.push(video.currentSrc);
                }
            });
            const iframe = document.querySelectorAll("iframe");
            if (iframe.length > 0) {
                iframe.forEach(function (iframe) {
                    if (iframe.contentDocument == null) { return true; }
                    iframe.contentDocument.querySelectorAll("video, audio").forEach(function (video) {
                        if (video.currentSrc != "" && video.currentSrc != undefined) {
                            videoObj.push(video);
                            videoSrc.push(video.currentSrc);
                        }
                    });
                });
            }
            if (videoObj.length > 0) {
                if (videoObj.length !== _videoObj.length || videoSrc.toString() !== _videoSrc.toString()) {
                    _videoSrc = videoSrc;
                    _videoObj = videoObj;
                }
                Message.index = Message.index == -1 ? 0 : Message.index;
                const video = videoObj[Message.index];
                const timePCT = video.currentTime / video.duration * 100;
                sendResponse({
                    time: timePCT,
                    currentTime: video.currentTime,
                    duration: video.duration,
                    volume: video.volume,
                    count: _videoObj.length,
                    src: _videoSrc,
                    paused: video.paused,
                    loop: video.loop,
                    speed: video.playbackRate,
                    muted: video.muted,
                    type: video.tagName.toLowerCase(),
                    videoStatus: videoObj.map(v => v.paused ? 1 : 0)
                });
                return true;
            }
            sendResponse({ count: 0 });
            return true;
        }

        if (Message.Message === "nasHlsVariants") {
            nasAddTrace("Playlist HLS reçue", {
                frame: Message.sourceFrameId,
                scène: Message.sourceSceneId || nasSceneIdFromUrl(Message.sourceFrameUrl),
                variantes: Array.isArray(Message.variants) ? Message.variants.length : 0,
                url: Message.masterUrl
            });

            if (nasIsHotMoviesDescriptionPage && Message.sourceFrameId === 0) {
                nasAddTrace("Playlist HLS ignorée", {
                    raison: "page descriptive / frame 0",
                    url: Message.masterUrl
                });
                sendResponse("ignored");
                return true;
            }

            const sceneId = String(Message.sourceSceneId || "").trim() || nasSceneIdFromUrl(Message.sourceFrameUrl);
            const frameState = nasSceneFrameStatus.get(String(sceneId || ""));
            if (frameState) {
                frameState.mediaSeen = true;
                frameState.sceneStreamReady = true;
            }
            const scene = nasSceneById(sceneId);

            // Une fois le plan connu, seuls les lecteurs de scène sont pertinents.
            if (nasIsHotMoviesDescriptionPage && nasMovieExtractionPlan && !sceneId) {
                nasAddTrace("Playlist HLS ignorée", {
                    raison: "aucune scène associée",
                    url: Message.masterUrl
                });
                sendResponse("ignored");
                return true;
            }

            nasAddTrace("Playlist HLS ajoutée", {
                scène: sceneId || "film",
                url: Message.masterUrl
            });
            nasVideos.set(Message.masterUrl, {
                title: scene?.title || Message.title || "Vidéo",
                type: "HLS",
                masterUrl: Message.masterUrl,
                variants: Message.variants || [],
                duration: Message.duration || null,
                selected: -1,
                referer: Message.referer || "",
                cookie: Message.cookie || "",
                sourceFrameUrl: Message.sourceFrameUrl || "",
                sceneId: sceneId,
                sceneIndex: scene?.indexInFilm || null,
                scene: scene || null,
            });

            applyNasDefaultSelections();
            updateNasFabCount();

            const detectedVideo = nasVideos.get(Message.masterUrl);
            if (detectedVideo) {
                checkNasVideoPresence(detectedVideo);
            }

            if (nasPanel) {
                renderNasPanel();
            }

            sendResponse("ok");
            return true;
        }

        function updateNasFabCount() {
            const renderableCount = getNasRenderableVideos().length;
            const count = renderableCount || nasMedia.size;

            if (nasFabBadge) {
                nasFabBadge.textContent = count;
            }
        }

        // 速度控制
        if (Message.Message == "speed") {
            if (_videoObj[Message.index]?.playbackRate !== undefined) {
                _videoObj[Message.index].playbackRate = Message.speed;
            }
            return true;
        }
        // 画中画
        if (Message.Message == "pip") {
            if (document.pictureInPictureElement) {
                try { document.exitPictureInPicture(); } catch (e) { return true; }
                sendResponse({ state: false });
                return true;
            }
            try { _videoObj[Message.index].requestPictureInPicture(); } catch (e) { return true; }
            sendResponse({ state: true });
            return true;
        }
        // 全屏
        if (Message.Message == "fullScreen") {
            if (document.fullscreenElement) {
                try { document.exitFullscreen(); } catch (e) { return true; }
                sendResponse({ state: false });
                return true;
            }
            setTimeout(function () {
                try { _videoObj[Message.index].requestFullscreen(); } catch (e) { return true; }
            }, 500);
            sendResponse({ state: true });
            return true;
        }
        // 播放
        if (Message.Message == "play") {
            _videoObj[Message.index]?.play();
            return true;
        }
        // 暂停
        if (Message.Message == "pause") {
            _videoObj[Message.index]?.pause();
            return true;
        }
        // 循环播放
        if (Message.Message == "loop") {
            if (_videoObj[Message.index]?.loop !== undefined) {
                _videoObj[Message.index].loop = Message.action;
            }
            return true;
        }
        // 设置音量
        if (Message.Message == "setVolume") {
            if (_videoObj[Message.index]?.volume !== undefined) {
                _videoObj[Message.index].volume = Message.volume;
            }
            sendResponse("ok");
            return true;
        }
        // 静音
        if (Message.Message == "muted") {
            if (_videoObj[Message.index]?.muted !== undefined) {
                _videoObj[Message.index].muted = Message.action;
            }
            return true;
        }
        // 设置视频进度
        if (Message.Message == "setTime") {
            if (_videoObj[Message.index]?.currentTime !== undefined && _videoObj[Message.index]?.duration !== undefined) {
                _videoObj[Message.index].currentTime = Message.time * _videoObj[Message.index].duration / 100;
            }
            sendResponse("ok");
            return true;
        }
        // 截图视频图片
        if (Message.Message == "screenshot") {
            try {
                let video = _videoObj[Message.index];
                let canvas = document.createElement("canvas");
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
                let link = document.createElement("a");
                link.href = canvas.toDataURL("image/jpeg");
                link.download = `${location.hostname}-${secToTime(video.currentTime)}.jpg`;
                link.click();
                canvas = null;
                link = null;
                sendResponse("ok");
                return true;
            } catch (e) { console.log(e); return true; }
        }
        if (Message.Message == "getKey") {
            sendResponse(Array.from(_key));
            return true;
        }
        if (Message.Message == "ffmpeg") {
            if (!Message.files) {
                window.postMessage(Message);
                sendResponse("ok");
                return true;
            }
            Message.quantity ??= Message.files.length;
            for (let item of Message.files) {
                const data = { ...Message, ...item };
                data.type = item.type ?? "video";
                if (data.data instanceof Blob) {
                    window.postMessage(data);
                } else {
                    fetch(data.data)
                        .then(response => response.blob())
                        .then(blob => {
                            data.data = blob;
                            window.postMessage(data);
                        });
                }
            }
            sendResponse("ok");
            return true;
        }

        if (Message.Message == "getPage") {
            if (Message.find) {
                const DOM = document.querySelector(Message.find);
                DOM ? sendResponse(DOM.innerHTML) : sendResponse("");
                return true;
            }
            sendResponse(document.documentElement.outerHTML);
            return true;
        }

        if (Message.Message == "getM3u8Text") {
            if (Message.url && m3u8Text.has(Message.url)) {
                sendResponse(m3u8Text.get(Message.url));
                return true;
            }
            sendResponse("");
            return true;
        }

        if (Message.Message == "getM3u8Cache") {
            fetch(Message.url, { method: "GET", cache: "force-cache" })
                .then(response => response.text())
                .then(text => sendResponse({ success: true, data: text }))
                .catch(() => sendResponse({ success: false, error: "Failed to fetch" }));
            return true;
        }
    });

    // Heart Beat
    var Port;
    function connect() {
        Port = chrome.runtime.connect(chrome.runtime.id, { name: "HeartBeat" });
        Port.postMessage("HeartBeat");
        Port.onMessage.addListener(function (message, Port) { return true; });
        Port.onDisconnect.addListener(connect);
    }
    connect();

    function secToTime(sec) {
        let time = "";
        let hour = Math.floor(sec / 3600);
        let min = Math.floor((sec % 3600) / 60);
        sec = Math.floor(sec % 60);
        if (hour > 0) { time = hour + "'"; }
        if (min < 10) { time += "0"; }
        time += min + "'";
        if (sec < 10) { time += "0"; }
        time += sec;
        return time;
    }
    const isFirefox = navigator.userAgent.includes('Firefox');
    const sendAddMedia = (data) => {
        chrome.runtime.sendMessage({
            Message: "addMedia",
            url: data.url,
            href: data.href ?? location.href,
            extraExt: data.ext,
            mime: data.mime,
            requestHeaders: { referer: data.referer },
            requestId: data.requestId
        });
    };
    window.addEventListener("message", (event) => {
        const action = ["catCatchAddMedia", "catCatchAddKey", "catCatchFFmpeg", "catCatchFFmpegResult", "catCatchCloseScript"];
        if (!event.data || !event.data.action || event.origin !== window.location.origin || !action.includes(event.data.action)) { return; }
        event.stopPropagation();
        event.stopImmediatePropagation();

        if (event.data.action == "catCatchAddMedia") {
            if (!event.data.url) { return; }

            /*
             * firefox 不允许直接下载跨域blob内容
             * fetch获取文本内容并缓存到m3u8Text中，供 m3u8.html调用获取。
             */
            if (event.data.url.startsWith("blob:") && isFirefox) {
                fetch(event.data.url)
                    .then(response => response.text())
                    .then(text => {
                        m3u8Text.set(event.data.url, text);
                        sendAddMedia(event.data);
                    });
                return;
            }
            sendAddMedia(event.data);
        }
        if (event.data.action == "catCatchAddKey") {
            let key = event.data.key;
            if (key instanceof ArrayBuffer || key instanceof Array) {
                key = ArrayToBase64(key);
            }
            if (_key.has(key)) { return; }
            _key.add(key);
            chrome.runtime.sendMessage({
                Message: "send2local",
                action: "addKey",
                data: key,
            });
            chrome.runtime.sendMessage({
                Message: "popupAddKey",
                data: key,
                url: event.data.url,
            });
        }
        if (event.data.action == "catCatchFFmpeg") {
            if (!event.data.use ||
                !event.data.files ||
                !event.data.files instanceof Array ||
                event.data.files.length == 0
            ) { return; }
            event.data.title = event.data.title ?? document.title ?? new Date().getTime().toString();
            event.data.title = event.data.title.replaceAll('"', "").replaceAll("'", "").replaceAll(" ", "");
            let data = {
                Message: event.data.action,
                action: event.data.use,
                files: event.data.files,
                url: event.data.href ?? event.source.location.href,
            };
            data = { ...event.data, ...data };
            chrome.runtime.sendMessage(data);
        }
        if (event.data.action == "catCatchFFmpegResult") {
            if (!event.data.state || !event.data.tabId) { return; }
            chrome.runtime.sendMessage({ Message: "catCatchFFmpegResult", ...event.data });
        }
        if (event.data.action == "catCatchCloseScript") {
            if (!event.data.script || !event.isTrusted) { return; }
            chrome.runtime.sendMessage({ Message: "closeScript", ...event.data });
        }

    }, { capture: true });

    function ArrayToBase64(data) {
        try {
            let bytes = new Uint8Array(data);
            let binary = "";
            for (let i = 0; i < bytes.byteLength; i++) {
                binary += String.fromCharCode(bytes[i]);
            }
            if (typeof _btoa == "function") {
                return _btoa(binary);
            }
            return btoa(binary);
        } catch (e) {
            return false;
        }
    }
})();