const mainMenu = document.getElementById('main-menu');
        const lobbyScreen = document.getElementById('lobby-screen');
        const lobbyTitle = document.getElementById('lobby-title');
        const lobbyContent = document.getElementById('lobby-content');
        const cards = document.querySelectorAll('.card');
        const slots = document.querySelectorAll('.player-slot');
        const enemySlots = document.querySelectorAll('.enemy-slot');
        const battleBtn = document.getElementById('battle-btn');
        const enemyHpDisplay = document.getElementById('enemy-hp');
        const playerHpDisplay = document.getElementById('player-hp');
        const turnBanner = document.getElementById('turn-banner');
        const wheelOverlay = document.getElementById('wheel-overlay');
        const wheelNeedle = document.getElementById('wheel-needle');
        const resultText = document.getElementById('result-text');
        const startBattleBtn = document.getElementById('btn-start-battle');
        const leaveMatchBtn = document.getElementById('btn-leave-match');
        const profilePanel = document.getElementById('profile-panel');
        const settingsPanel = document.getElementById('settings-panel');
        const profileNameInput = document.getElementById('profile-name-input');
        const profileSaveStatus = document.getElementById('profile-save-status');
        const characterGrid = document.getElementById('character-grid');
        const cardTooltip = document.getElementById('card-tooltip');

        let lobbyTimeout;
        let isBiomePhase = false;
        let biomesPlaced = 0;
        let isPlayerTurn = false;
        let currentMana = 3;
        let maxMana = 5;
        let enemyHp = 20;
        let playerHp = 15;
        let maxPlayerHp = 15;
        let combatMode = "attack";
        let currentDamagePool = 0;
        let isWheelActive = false;
        let needlePosition = 0;
        const wheelSpeedRange = { min: 1.15, max: 1.85 };
        const wheelSpeedGrowthRange = { min: 0.04, max: 0.12 };
        let needleSpeed = wheelSpeedRange.min;
        let movingRight = true;
        let animationFrame = null;
        let draggedBiome = null;
        let draggedCard = null;
        let selectedBiome = null;
        let selectedCard = null;
        const enemyCreatures = [
            { name: 'Domuz', img: 'domuzv2.jpg', atk: 2, hp: 4 },
            { name: 'Corn Ronin', img: 'assets/cards/corn-ronin-board.png', atk: 1, hp: 6 },
            { name: 'Blue Slimey', img: 'assets/cards/blue-slimey-board.png', atk: 2, hp: 6 },
            { name: 'The Sludger', img: 'assets/cards/the-sludger-board.png', atk: 1, hp: 8 },
            { name: 'Shark', img: 'assets/cards/shark-board.png', atk: 2, hp: 10 },
            { name: 'Paladim', img: 'assets/cards/paladim-board.png', atk: 3, hp: 7 }
        ];

        const characterDefs = {
            finn: { name: "Finn", mark: "FN", hp: 15, colorA: "#2f80ed", colorB: "#f2c94c", role: "Kilic ve cesaret", desc: "Saldiri kartlarina dogal +1 hasar verir.", bonus: "attack", img: "assets/characters/finn.png" },
            jake: { name: "Jake", mark: "JK", hp: 17, colorA: "#f2994a", colorB: "#f2c94c", role: "Esnek savunma", desc: "Rakip saldirilarindan 1 hasar eksiltir.", bonus: "guard", img: "assets/characters/jake.png" },
            bmo: { name: "BMO", mark: "BMO", hp: 14, colorA: "#16a085", colorB: "#81ecec", role: "Teknoloji destegi", desc: "Savas basinda +1 Buyu ile baslar.", bonus: "mana", img: "assets/characters/bmo.png" },
            bubblegum: { name: "Sakiz Prenses", mark: "PB", hp: 16, colorA: "#e84393", colorB: "#fd79a8", role: "Bilim ve tedavi", desc: "Her savasta +2 Can bonusu alir.", bonus: "health", img: "assets/characters/bubblegum.png" },
            iceking: { name: "Buz Krali", mark: "ICE", hp: 15, colorA: "#0984e3", colorB: "#dff9fb", role: "Buz buyusu", desc: "Rakip saldirilarini 1 hasar zayiflatir.", bonus: "freeze", img: "assets/characters/iceking-clean.png" },
            peppermint: { name: "Seker Adam", mark: "PU", hp: 15, colorA: "#e74c3c", colorB: "#ffffff", role: "Nane sirlari", desc: "Saldiri ve savunmaya kucuk buyu destegi verir.", bonus: "dark", img: "assets/characters/peppermint-clean.png" }
        };

        const profileStoreKey = "cardWarsProfileV2";
        const settingsStoreKey = "cardWarsSettingsV1";
        const memoryStore = {};
        let profile = loadProfile();
        let selectedCharacterId = profile ? profile.character : "finn";
        let settings = loadSettings();
        let audioContext = null;
        let musicTimer = null;
        let musicStep = 0;
        let musicAudio = null;
        let musicTrackChecked = false;
        let musicTrackAvailable = false;
        let isOnlineMatch = false;
        let onlineRoomId = "";
        let onlinePlayerId = "";
        let onlineRole = "";
        let onlineLastSeq = 0;
        let onlinePollTimer = null;
        let onlineStarted = false;
        let onlineMatchResolved = false;
        let isGameActive = false;
        let pendingDefendDamage = 0;
        onlinePlayerId = getSessionPlayerId();

        function safeRead(key) {
            if (memoryStore[key]) return memoryStore[key];

            try {
                return localStorage.getItem(key);
            } catch (err) {
                return null;
            }
        }

        function safeWrite(key, value) {
            memoryStore[key] = value;

            try {
                localStorage.setItem(key, value);
                return true;
            } catch (err) {
                return false;
            }
        }

        function safeRemove(key) {
            delete memoryStore[key];

            try {
                localStorage.removeItem(key);
            } catch (err) {}
        }

        function getSessionPlayerId() {
            try {
                return sessionStorage.getItem("cardWarsOnlinePlayerId") || "";
            } catch (err) {
                return "";
            }
        }

        function setSessionPlayerId(value) {
            onlinePlayerId = value;

            try {
                sessionStorage.setItem("cardWarsOnlinePlayerId", value);
            } catch (err) {}
        }

        function loadProfile() {
            try {
                const saved = JSON.parse(safeRead(profileStoreKey));
                if (saved && saved.character === "cinnamon") saved.character = "peppermint";
                if (saved && saved.name && characterDefs[saved.character]) {
                    saved.characterLocked = saved.characterLocked !== false;
                    return saved;
                }
            } catch (err) {}

            return null;
        }

        function saveProfile() {
            if (!profile) return;
            profile.level = getLevel(profile.xp);
            const persisted = safeWrite(profileStoreKey, JSON.stringify(profile));
            updateProfileSummary();
            profileSaveStatus.innerText = persisted ? "Profil kaydedildi." : "Profil bu oturum icin kaydedildi. Kalici kayit icin oyunu localhost linkinden ac.";
        }

        function loadSettings() {
            try {
                const saved = JSON.parse(safeRead(settingsStoreKey));
                if (saved) return {
                    sound: saved.sound !== false,
                    music: saved.music !== false,
                    volume: Number(saved.volume || 45),
                    musicVolume: Number(saved.musicVolume || 35)
                };
            } catch (err) {}

            return { sound: true, music: true, volume: 45, musicVolume: 35 };
        }

        function saveSettings() {
            safeWrite(settingsStoreKey, JSON.stringify(settings));
        }

        function getLevel(xp) {
            return Math.floor(Math.max(0, xp) / 100) + 1;
        }

        function getXpProgress(xp) {
            return Math.max(0, xp) % 100;
        }

        function renderCharacterGrid() {
            characterGrid.innerHTML = "";
            const characterLocked = !!(profile && profile.characterLocked);
            Object.keys(characterDefs).forEach(function(id) {
                const character = characterDefs[id];
                const option = document.createElement('button');
                option.className = "character-option" + (id === selectedCharacterId ? " selected" : "") + (characterLocked && id !== selectedCharacterId ? " locked" : "");
                option.disabled = characterLocked && id !== selectedCharacterId;
                option.style.setProperty('--char-a', character.colorA);
                option.style.setProperty('--char-b', character.colorB);
                option.style.backgroundImage = "linear-gradient(rgba(0,0,0,0.02), rgba(0,0,0,0.42)), url('" + character.img + "')";
                option.innerHTML = '<div class="character-mark">' + character.mark + '</div><strong>' + character.name + '</strong><span>' + character.role + '</span><span>' + (characterLocked && id === selectedCharacterId ? "Secilen karakter kilitlendi." : character.desc) + '</span>';
                option.addEventListener('click', function() {
                    if (characterLocked) {
                        profileSaveStatus.innerText = "Karakter secimi kilitli. Degistirmek icin profili sifirla.";
                        return;
                    }
                    selectedCharacterId = id;
                    renderCharacterGrid();
                    playTone("select");
                });
                characterGrid.appendChild(option);
            });
        }

        function updateProfileSummary() {
            const nameDisplay = document.getElementById('profile-name-display');
            const xpDisplay = document.getElementById('profile-xp-display');

            if (!profile) {
                nameDisplay.innerText = "Profil yok";
                xpDisplay.innerText = "Karakter ve seviye sec";
                return;
            }

            const character = characterDefs[profile.character] || characterDefs.finn;
            nameDisplay.innerText = profile.name + " - " + character.name;
            xpDisplay.innerText = "Seviye " + getLevel(profile.xp) + " | XP " + getXpProgress(profile.xp) + "/100 | Toplam " + profile.xp;
        }

        function openProfilePanel() {
            profileNameInput.value = profile ? profile.name : "";
            profileSaveStatus.innerText = "";
            if (profile && profile.characterLocked) {
                selectedCharacterId = profile.character;
                profileSaveStatus.innerText = "Karakter secimi kilitli. Degistirmek icin profili sifirla.";
            }
            profilePanel.style.display = "flex";
            renderCharacterGrid();
            setTimeout(function() { profileNameInput.focus(); }, 50);
        }

        function closeProfilePanel() {
            profilePanel.style.display = "none";
        }

        function ensureProfile() {
            if (profile) return true;
            openProfilePanel();
            alert("Oyuna baslamak icin once profil olustur ve karakter sec.");
            return false;
        }

        function updateSettingsUI() {
            document.getElementById('sound-toggle').checked = settings.sound;
            document.getElementById('music-toggle').checked = settings.music;
            document.getElementById('volume-range').value = settings.volume;
            document.getElementById('music-volume-range').value = settings.musicVolume;
        }

        function playTone(type) {
            if (!settings.sound) return;

            try {
                audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
                const osc = audioContext.createOscillator();
                const gain = audioContext.createGain();
                const volume = Math.max(0, Math.min(1, settings.volume / 100));
                const freqs = { click: 260, select: 420, attack: 520, hit: 180, win: 720, lose: 120 };
                osc.frequency.value = freqs[type] || 300;
                osc.type = type === "lose" ? "sawtooth" : "square";
                gain.gain.setValueAtTime(0.001, audioContext.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.08 * volume, audioContext.currentTime + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.16);
                osc.connect(gain);
                gain.connect(audioContext.destination);
                osc.start();
                osc.stop(audioContext.currentTime + 0.18);
            } catch (err) {}
        }

        function ensureAudioContext() {
            audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
            if (audioContext.state === "suspended") audioContext.resume();
            return audioContext;
        }

        function playMusicNote(freq, duration) {
            if (!settings.sound || !settings.music) return;

            try {
                const ctx = ensureAudioContext();
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                const volume = Math.max(0, Math.min(1, settings.musicVolume / 100));
                osc.frequency.value = freq;
                osc.type = "triangle";
                gain.gain.setValueAtTime(0.001, ctx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.035 * volume, ctx.currentTime + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start();
                osc.stop(ctx.currentTime + duration + 0.02);
            } catch (err) {}
        }

        function updateMusicAudioVolume() {
            if (!musicAudio) return;
            musicAudio.volume = Math.max(0, Math.min(1, settings.musicVolume / 100));
        }

        async function hasMusicTrack() {
            if (musicTrackChecked) return musicTrackAvailable;
            musicTrackChecked = true;

            try {
                const response = await fetch("assets/audio/theme.mp3", { method: "HEAD", cache: "no-store" });
                musicTrackAvailable = response.ok;
            } catch (err) {
                musicTrackAvailable = false;
            }

            return musicTrackAvailable;
        }

        async function startBackgroundMusic() {
            if (musicTimer || !settings.sound || !settings.music) return;
            if (musicAudio && !musicAudio.paused) return;

            if (await hasMusicTrack()) {
                musicAudio = musicAudio || new Audio("assets/audio/theme.mp3");
                musicAudio.loop = true;
                updateMusicAudioVolume();
                musicAudio.play().catch(function() {});
                return;
            }

            const melody = [392, 440, 523, 440, 349, 392, 440, 330, 392, 494, 440, 392];
            musicTimer = setInterval(function() {
                playMusicNote(melody[musicStep % melody.length], 0.24);
                musicStep++;
            }, 520);
        }

        function stopBackgroundMusic() {
            if (musicAudio) {
                musicAudio.pause();
                musicAudio.currentTime = 0;
            }
            if (musicTimer) {
                clearInterval(musicTimer);
                musicTimer = null;
            }
        }

        async function apiRequest(path, options) {
            if (location.protocol === "file:") {
                throw new Error("server_required");
            }

            const response = await fetch(path, Object.assign({
                headers: { "Content-Type": "application/json" }
            }, options || {}));

            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "api_error");
            return data;
        }

        function showServerNeeded() {
            lobbyTitle.innerText = "SUNUCU GEREKIYOR";
            lobbyContent.innerHTML = '<p style="max-width:520px; line-height:1.45;">Arkadas linki ve telefon/PC oyunu icin dosyayi file:// ile degil, yerel sunucu ile acmalisin.</p><p style="margin-top:14px; color:#f1c40f; font-weight:bold;">Bu klasorde su komutu calistir:<br>node server.js</p><p style="margin-top:12px;">Sonra PC ve telefon ayni Wi-Fi agindayken verilen http://IP:8787 adresinden girin.</p>';
        }

        async function getShareLink(roomId) {
            let origin = location.origin;

            if (location.hostname === "127.0.0.1" || location.hostname === "localhost") {
                try {
                    const info = await apiRequest("/api/info");
                    if (info.ips && info.ips[0]) origin = location.protocol + "//" + info.ips[0] + ":" + info.port;
                } catch (err) {}
            }

            return origin + "/?room=" + encodeURIComponent(roomId);
        }

        function remoteRole() {
            return onlineRole === "host" ? "guest" : "host";
        }

        function getRemoteProfile(room) {
            if (!room || !room.players) return null;
            const remote = room.players[remoteRole()];
            return remote ? remote.profile : null;
        }

        function updateOpponentFromProfile(remoteProfile) {
            const character = remoteProfile && characterDefs[remoteProfile.character] ? characterDefs[remoteProfile.character] : characterDefs.bmo;
            document.getElementById('opponent-name-text').innerText = remoteProfile ? remoteProfile.name : "Arkadasin";
            document.getElementById('opponent-avatar-pic').innerText = character.mark;
            document.getElementById('opponent-avatar-pic').style.backgroundImage = "url('" + character.img + "')";
            document.getElementById('opponent-avatar-pic').style.backgroundColor = character.colorA;
            document.getElementById('opponent-avatar-pic').style.borderColor = character.colorB;
        }

        async function sendOnlineProfile() {
            if (!isOnlineMatch || !profile) return;
            await apiRequest("/api/rooms/" + onlineRoomId + "/profile", {
                method: "POST",
                body: JSON.stringify({ playerId: onlinePlayerId, profile })
            });
        }

        async function sendOnlineEvent(type, payload) {
            if (!isOnlineMatch) return;

            try {
                await apiRequest("/api/rooms/" + onlineRoomId + "/events", {
                    method: "POST",
                    body: JSON.stringify({ playerId: onlinePlayerId, type, payload })
                });
            } catch (err) {
                showBanner("BAGLANTI KESILDI");
            }
        }

        function goHome() {
            const base = location.origin && location.origin !== "null" ? location.origin + "/" : "index.html";
            location.href = base;
        }

        async function leaveOnlineMatch(reason) {
            if (!isOnlineMatch || onlineMatchResolved) {
                goHome();
                return;
            }

            const started = onlineStarted;
            onlineMatchResolved = true;
            await sendOnlineEvent("leave", { started, reason: reason || "manual" });

            if (onlinePollTimer) clearInterval(onlinePollTimer);
            onlinePollTimer = null;

            if (started) {
                const xpDelta = recordMatchResult(false);
                playTone("lose");
                alert("Mactan ayrildin. Hukumlu maglubiyet: " + xpDelta + " XP");
            }

            goHome();
        }

        function leaveCurrentMatch(reason) {
            if (isOnlineMatch) {
                leaveOnlineMatch(reason);
                return;
            }

            if (isGameActive) {
                const xpDelta = recordMatchResult(false);
                playTone("lose");
                alert("Mactan ayrildin. Maglubiyet yazildi: " + xpDelta + " XP");
            }

            goHome();
        }

        function handleOpponentLeft(started) {
            if (onlineMatchResolved) return;
            onlineMatchResolved = true;
            if (onlinePollTimer) clearInterval(onlinePollTimer);
            onlinePollTimer = null;

            if (started) {
                const xpDelta = recordMatchResult(true);
                playTone("win");
                alert("Rakibin mactan ayrildi. Galibiyet senin! +" + xpDelta + " XP");
            } else {
                alert("Arkadasin odadan ayrildi. Menuye donuluyor.");
            }

            goHome();
        }

        function startOnlinePolling() {
            if (onlinePollTimer) clearInterval(onlinePollTimer);
            onlinePollTimer = setInterval(pollOnlineRoom, 900);
            pollOnlineRoom();
        }

        async function pollOnlineRoom() {
            if (!isOnlineMatch || !onlineRoomId) return;

            try {
                const data = await apiRequest("/api/rooms/" + onlineRoomId + "/state?since=" + onlineLastSeq);
                const room = data.room;
                const remoteProfile = getRemoteProfile(room);
                const leavingEvent = data.events.find(function(event) {
                    return event.type === "leave" && event.playerId !== onlinePlayerId;
                });

                if (leavingEvent) {
                    onlineLastSeq = Math.max(onlineLastSeq, leavingEvent.seq);
                    handleOnlineEvent(leavingEvent);
                    return;
                }

                if (remoteProfile) updateOpponentFromProfile(remoteProfile);

                if (!onlineStarted && room.players.host && room.players.guest && room.players.host.profile && room.players.guest.profile) {
                    onlineStarted = true;
                    updateOpponentFromProfile(remoteProfile);
                    startGame();
                    showBanner(onlineRole === "host" ? "SEN BASLIYORSUN" : "ARKADASIN BASLIYOR");
                }

                data.events.forEach(function(event) {
                    onlineLastSeq = Math.max(onlineLastSeq, event.seq);
                    if (event.playerId === onlinePlayerId) return;
                    handleOnlineEvent(event);
                });
            } catch (err) {}
        }

        function handleOnlineEvent(event) {
            if (event.type === "leave") {
                handleOpponentLeft(!!event.payload.started);
                return;
            }

            if (!onlineStarted && event.type !== "profile") return;

            if (event.type === "biomePlaced") {
                const slot = enemySlots[event.payload.index];
                const land = slot ? slot.parentElement : null;
                if (land) {
                    land.setAttribute('data-biome', event.payload.biome);
                    setBiomeArt(land, event.payload.biome, event.payload.color, event.payload.img);
                }
            }

            if (event.type === "cardPlaced") {
                const slot = enemySlots[event.payload.index];
                if (slot) renderSlotCard(slot, event.payload.card, true);
            }

            if (event.type === "attack") {
                isPlayerTurn = false;
                const damage = Number(event.payload.damage || 0);
                if (damage > 0) {
                    openWheel("defend", damage, "ARKADASIN SALDIRDI!\nBLOKE ET!", "#e74c3c");
                } else {
                    showBanner("ARKADASIN ISKALADI");
                    isPlayerTurn = true;
                    currentMana = (characterDefs[selectedCharacterId] || characterDefs.finn).bonus === "mana" ? 4 : 3;
                    updateManaDisplay();
                    sendOnlineEvent("defendResult", { damageTaken: 0, hp: playerHp });
                }
            }

            if (event.type === "defendResult") {
                enemyHp = Math.max(0, Number(event.payload.hp || enemyHp));
                enemyHpDisplay.innerText = "HP: " + enemyHp;

                if (enemyHp <= 0) {
                    const xpDelta = recordMatchResult(true);
                    playTone("win");
                    alert("TEBRIKLER! Arkadasini yendin! +" + xpDelta + " XP");
                    location.reload();
                    return;
                }

                isPlayerTurn = true;
                currentMana = (characterDefs[selectedCharacterId] || characterDefs.finn).bonus === "mana" ? 4 : 3;
                updateManaDisplay();
                showBanner("SENIN SIRAN");
            }
        }

        async function createOnlineRoom() {
            isOnlineMatch = true;
            onlineStarted = false;
            onlineMatchResolved = false;
            leaveMatchBtn.style.display = "block";

            try {
                const data = await apiRequest("/api/rooms", { method: "POST", body: "{}" });
                onlineRoomId = data.roomId;
                setSessionPlayerId(data.playerId);
                onlineRole = data.role;
                await sendOnlineProfile();

                const shareLink = await getShareLink(onlineRoomId);
                lobbyTitle.innerText = "ODA KURULDU";
                lobbyContent.innerHTML = '<p style="margin-bottom: 15px; font-size: 18px;">Bu baglantiyi arkadasina gonder:</p><input id="room-link-input" type="text" value="' + shareLink + '" readonly style="padding: 12px; width: min(520px, 88vw); text-align: center; font-size: 14px; font-weight: bold; border-radius: 8px; border: 2px solid #3498db; background: #1a252f; color: #f1c40f; margin-bottom: 15px;"><br><button id="btn-copy-link" style="padding: 12px 25px; font-size: 16px; background: #3498db; color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: bold;">Baglantiyi Kopyala</button><p id="waiting-msg" style="margin-top: 25px; font-size: 20px; color: #2ecc71;">Arkadasinin odaya baglanmasi bekleniyor...</p>';
                document.getElementById('btn-copy-link').addEventListener('click', function(e) {
                    const input = document.getElementById('room-link-input');
                    input.select();
                    if (navigator.clipboard) navigator.clipboard.writeText(input.value).catch(function() {});
                    e.target.innerText = "Kopyalandi!";
                    e.target.style.background = "#2ecc71";
                });
                startOnlinePolling();
            } catch (err) {
                showServerNeeded();
            }
        }

        async function joinOnlineRoom(roomId) {
            if (!ensureProfile()) return;

            isOnlineMatch = true;
            onlineStarted = false;
            onlineMatchResolved = false;
            onlineRoomId = roomId;
            mainMenu.style.display = 'none';
            lobbyScreen.style.display = 'flex';
            leaveMatchBtn.style.display = "block";
            lobbyTitle.innerText = "ODAYA BAGLANILIYOR";
            lobbyContent.innerHTML = '<p style="margin-top:15px; font-size:18px;">Arkadasinin odasi kontrol ediliyor...</p>';

            try {
                const data = await apiRequest("/api/rooms/" + roomId + "/join", {
                    method: "POST",
                    body: JSON.stringify({ playerId: onlinePlayerId || null })
                });
                setSessionPlayerId(data.playerId);
                onlineRole = data.role;
                await sendOnlineProfile();
                lobbyTitle.innerText = "ODAYA BAGLANDIN";
                lobbyContent.innerHTML = '<p style="margin-top:15px; font-size:18px;">Iki profil hazir olunca oyun baslayacak...</p>';
                startOnlinePolling();
            } catch (err) {
                lobbyTitle.innerText = "ODA BULUNAMADI";
                lobbyContent.innerHTML = '<p style="margin-top:15px; font-size:18px;">Baglanti gecersiz, oda dolu ya da sunucu kapali.</p>';
            }
        }

        function updatePlayerHeroFromProfile() {
            const character = characterDefs[selectedCharacterId] || characterDefs.finn;
            const avatar = document.getElementById('player-avatar-pic');
            document.getElementById('player-name-text').innerText = profile ? profile.name : character.name;
            avatar.innerText = character.mark;
            avatar.style.backgroundImage = "url('" + character.img + "')";
            avatar.style.backgroundColor = character.colorA;
            avatar.style.borderColor = character.colorB;

            maxPlayerHp = character.hp + (character.bonus === "health" ? 2 : 0);
            playerHp = maxPlayerHp;
            maxMana = 5;
            currentMana = character.bonus === "mana" ? 4 : 3;
            playerHpDisplay.innerText = "HP: " + playerHp;
            updateManaDisplay();
        }

        function updateManaDisplay() {
            document.getElementById('mana-display').innerText = "Buyu: " + currentMana + "/" + maxMana;
        }

        function initBiomeCards() {
            document.querySelectorAll('.biome-card').forEach(function(card) {
                const color = card.getAttribute('data-color') || "#7f8c8d";
                const imagePath = card.getAttribute('data-img');
                card.style.backgroundColor = color;
                card.style.backgroundImage = imagePath
                    ? "linear-gradient(rgba(0,0,0,0.05), rgba(0,0,0,0.32)), url('" + imagePath + "')"
                    : "linear-gradient(155deg, " + color + ", #1a252f)";
            });

            document.querySelectorAll('.landscape').forEach(function(land) {
                land.setAttribute('data-label', land.classList.contains('enemy-landscape') ? "Rakip Bolgesi" : "Bos Bolge");
            });
        }

        function getCardHp(card) {
            if (card.getAttribute('data-hp')) return card.getAttribute('data-hp');
            const hpText = card.querySelector('.atk-def span:last-child');
            if (!hpText) return "?";
            const match = hpText.innerText.match(/\d+/);
            return match ? match[0] : "?";
        }

        function getCardAbility(card) {
            return card.getAttribute('data-ability') || "Ozel yetenek yok.";
        }

        function initTooltip() {
            document.addEventListener('mousemove', function(e) {
                const target = e.target.closest('.card, .card-slot');
                const name = target ? target.getAttribute('data-name') : "";

                if (!target || !name || name === "Bos" || name === "Rakip") {
                    cardTooltip.style.display = "none";
                    return;
                }

                const atk = target.getAttribute('data-atk') || "0";
                const hp = target.classList.contains('card') ? getCardHp(target) : (target.getAttribute('data-hp') || "?");
                const ability = target.classList.contains('card') ? getCardAbility(target) : (target.getAttribute('data-ability') || "Ozel yetenek yok.");
                cardTooltip.innerHTML = "<strong>" + name + "</strong><span>Guc: " + atk + " | Can: " + hp + "</span><span>" + ability + "</span>";
                cardTooltip.style.left = Math.min(window.innerWidth - 230, e.clientX + 14) + "px";
                cardTooltip.style.top = Math.min(window.innerHeight - 120, e.clientY + 14) + "px";
                cardTooltip.style.display = "block";
            });
        }

        function boardAttackBonus() {
            let bonus = 0;
            const character = characterDefs[selectedCharacterId] || characterDefs.finn;
            if (character.bonus === "attack") bonus += 1;
            if (character.bonus === "dark") bonus += 1;
            slots.forEach(function(slot) {
                const special = slot.getAttribute('data-special');
                if (special === "finn" || special === "peppermint") bonus += 1;
            });
            return bonus;
        }

        function boardDefenseReduction() {
            let reduction = 0;
            const character = characterDefs[selectedCharacterId] || characterDefs.finn;
            if (character.bonus === "guard" || character.bonus === "freeze") reduction += 1;
            if (character.bonus === "dark") reduction += 1;
            slots.forEach(function(slot) {
                const special = slot.getAttribute('data-special');
                if (special === "jake" || special === "peppermint") reduction += 1;
                if (special === "iceking") reduction += 2;
            });
            return reduction;
        }

        function applyPlacementAbility(card) {
            const special = card.getAttribute('data-special');

            if (special === "bmo") {
                currentMana = Math.min(maxMana, currentMana + 1);
                updateManaDisplay();
                showBanner("BMO +1 BUYU VERDI");
            }

            if (special === "bubblegum") {
                playerHp = Math.min(maxPlayerHp, playerHp + 2);
                playerHpDisplay.innerText = "HP: " + playerHp;
                showBanner("SAKIZ PRENSES +2 CAN");
            }
        }

        function recordMatchResult(won) {
            if (!profile) return 0;
            const delta = won ? 35 : -15;
            profile.xp = Math.max(0, (profile.xp || 0) + delta);
            profile.wins = (profile.wins || 0) + (won ? 1 : 0);
            profile.losses = (profile.losses || 0) + (won ? 0 : 1);
            saveProfile();
            return delta;
        }

        document.getElementById('btn-profile-summary').addEventListener('click', openProfilePanel);
        document.getElementById('btn-close-profile').addEventListener('click', closeProfilePanel);
        document.getElementById('btn-save-profile').addEventListener('click', function() {
            const name = profileNameInput.value.trim();
            if (!name) {
                profileSaveStatus.innerText = "Oyuncu adi bos olamaz.";
                alert("Profil icin oyuncu adi yaz.");
                return;
            }

            profile = profile || { xp: 0, wins: 0, losses: 0 };
            profile.name = name;
            if (!profile.characterLocked) {
                profile.character = selectedCharacterId;
                profile.characterLocked = true;
            } else {
                selectedCharacterId = profile.character;
            }
            saveProfile();
            setTimeout(closeProfilePanel, 350);
            playTone("select");
            startBackgroundMusic();
            const pendingRoom = new URLSearchParams(location.search).get("room");
            if (pendingRoom && !isOnlineMatch) {
                setTimeout(function() { joinOnlineRoom(pendingRoom); }, 450);
            }
        });

        document.getElementById('btn-settings').addEventListener('click', function() {
            settingsPanel.style.display = "flex";
            updateSettingsUI();
        });
        document.getElementById('btn-close-settings').addEventListener('click', function() {
            settingsPanel.style.display = "none";
        });
        document.getElementById('sound-toggle').addEventListener('change', function(e) {
            settings.sound = e.target.checked;
            saveSettings();
            if (!settings.sound) stopBackgroundMusic();
            if (settings.sound && settings.music) startBackgroundMusic();
            playTone("select");
        });
        document.getElementById('music-toggle').addEventListener('change', function(e) {
            settings.music = e.target.checked;
            saveSettings();
            if (settings.music) startBackgroundMusic();
            else stopBackgroundMusic();
            playTone("select");
        });
        document.getElementById('volume-range').addEventListener('input', function(e) {
            settings.volume = Number(e.target.value);
            saveSettings();
        });
        document.getElementById('music-volume-range').addEventListener('input', function(e) {
            settings.musicVolume = Number(e.target.value);
            updateMusicAudioVolume();
            saveSettings();
        });
        document.getElementById('btn-reset-profile').addEventListener('click', function() {
            if (!confirm("Profil puanlarini ve karakter secimini sifirlamak istiyor musun?")) return;
            safeRemove(profileStoreKey);
            profile = null;
            selectedCharacterId = "finn";
            updateProfileSummary();
            renderCharacterGrid();
            openProfilePanel();
        });

        renderCharacterGrid();
        updateProfileSummary();
        updateSettingsUI();
        initBiomeCards();
        initTooltip();
        if ("serviceWorker" in navigator && location.protocol !== "file:") {
            navigator.serviceWorker.register("/sw.js").catch(function() {});
        }
        if (!profile) openProfilePanel();
        const initialRoom = new URLSearchParams(location.search).get("room");
        if (initialRoom && profile) joinOnlineRoom(initialRoom);

        document.getElementById('btn-single').addEventListener('click', function() {
            if (!ensureProfile()) return;
            playTone("click");
            startBackgroundMusic();
            document.getElementById('opponent-name-text').innerText = "BMO";
            document.getElementById('opponent-avatar-pic').style.backgroundImage = "none";
            document.getElementById('opponent-avatar-pic').style.backgroundColor = "#1abc9c";
            startGame();
        });

        document.getElementById('btn-multi').addEventListener('click', function() {
            if (!ensureProfile()) return;
            playTone("click");
            startBackgroundMusic();
            mainMenu.style.display = 'none';
            lobbyScreen.style.display = 'flex';
            lobbyTitle.innerText = "DUNYA CAPINDA RAKIP ARANIYOR";
            lobbyContent.innerHTML = '<p style="margin-top:15px; font-size:18px;">En iyi eslesme bulunuyor...</p>';

            lobbyTimeout = setTimeout(function() {
                if (lobbyScreen.style.display === 'flex') {
                    alert("Coklu oyuncu sunuculari su an yapim asamasinda! Simdilik menuye yonlendiriliyorsunuz.");
                    lobbyScreen.style.display = 'none';
                    mainMenu.style.display = 'flex';
                }
            }, 3000);
        });

        document.getElementById('btn-friend').addEventListener('click', function() {
            if (!ensureProfile()) return;
            playTone("click");
            startBackgroundMusic();
            mainMenu.style.display = 'none';
            lobbyScreen.style.display = 'flex';
            lobbyTitle.innerText = "ODA HAZIRLANIYOR";
            lobbyContent.innerHTML = '<p style="margin-top:15px; font-size:18px;">Arkadas linki olusturuluyor...</p>';
            createOnlineRoom();
        });

        document.getElementById('btn-cancel-lobby').addEventListener('click', function() {
            if (isOnlineMatch) {
                leaveOnlineMatch("lobby_cancel");
                return;
            }

            clearTimeout(lobbyTimeout);
            lobbyScreen.style.display = 'none';
            mainMenu.style.display = 'flex';
        });

        leaveMatchBtn.addEventListener('click', function() {
            if (!confirm("Mactan ayrilmak istiyor musun? Oyun basladiysa bu sana maglubiyet yazar.")) return;
            leaveCurrentMatch("button");
        });

        function startGame() {
            clearTimeout(lobbyTimeout);
            lobbyScreen.style.display = 'none';
            mainMenu.style.display = 'none';
            profilePanel.style.display = 'none';
            settingsPanel.style.display = 'none';

            document.getElementById('header').style.display = 'flex';
            document.getElementById('board').style.display = 'flex';
            document.getElementById('biome-hand').style.display = 'flex';
            document.getElementById('card-hand').style.display = 'none';
            battleBtn.style.display = 'none';
            leaveMatchBtn.style.display = "block";
            wheelOverlay.style.display = 'none';
            resultText.style.display = 'none';
            isGameActive = true;

            isBiomePhase = true;
            isPlayerTurn = false;
            biomesPlaced = 0;
            startBattleBtn.disabled = true;
            enemyHp = 20;
            enemyHpDisplay.innerText = "HP: " + enemyHp;
            updatePlayerHeroFromProfile();

            setTimeout(function() { showBanner("BIOMLARINI YERLESTIR"); }, 500);
        }

        document.querySelectorAll('.biome-card').forEach(function(bc) {
            bc.addEventListener('dragstart', function() {
                if (!isBiomePhase) return;
                draggedBiome = this;
                this.classList.add('dragging');
            });
            bc.addEventListener('dragend', function() {
                this.classList.remove('dragging');
                draggedBiome = null;
            });
            bc.addEventListener('click', function() {
                if (!isBiomePhase) return;
                selectedBiome = this;
                document.querySelectorAll('.biome-card').forEach(function(card) { card.classList.remove('selected-pick'); });
                this.classList.add('selected-pick');
                showBanner("BIOM ICIN ALAN SEC");
            });
        });

        document.querySelectorAll('.player-landscape').forEach(function(land) {
            land.addEventListener('dragover', function(e) {
                e.preventDefault();
                if (isBiomePhase) this.classList.add('active');
            });
            land.addEventListener('dragleave', function() { this.classList.remove('active'); });
            land.addEventListener('drop', function(e) {
                e.preventDefault();
                this.classList.remove('active');

                placeBiomeOnLand(this, draggedBiome);
            });
            land.addEventListener('click', function() {
                placeBiomeOnLand(this, selectedBiome);
            });
        });

        startBattleBtn.addEventListener('click', function() {
            if (!isBiomePhase) return;
            biomesPlaced = countPlacedBiomes();

            if (biomesPlaced < 4) {
                alert("Oyuna baslamak icin 4 biom alanini da doldur.");
                return;
            }

            startGamePhase();
        });

        function startGamePhase() {
            const biomeTypes = [
                { b: 'cornfield', c: '#f1c40f', img: 'assets/biomes/cornfield-card.png' },
                { b: 'swamp', c: '#8e44ad', img: 'assets/biomes/swamp-card.png' },
                { b: 'blue-plains', c: '#2980b9', img: 'assets/biomes/blue-plains-card.png' },
                { b: 'sandlands', c: '#e67e22', img: 'assets/biomes/sandlands-card.png' }
            ];

            document.querySelectorAll('.enemy-landscape').forEach(function(land) {
                const rand = biomeTypes[Math.floor(Math.random() * biomeTypes.length)];
                land.setAttribute('data-biome', rand.b);
                setBiomeArt(land, rand.b, rand.c, rand.img);
            });

            isBiomePhase = false;
            isPlayerTurn = isOnlineMatch ? onlineRole === "host" : true;
            document.getElementById('biome-hand').style.display = 'none';
            document.getElementById('card-hand').style.display = 'flex';
            battleBtn.style.display = 'block';

            showBanner(isPlayerTurn ? "SENIN SIRAN! KARTINI DIZ" : "ARKADASININ SIRASI");
        }

        function getBiomeName(biomeType) {
            const names = {
                cornfield: "Misir Tarlasi",
                swamp: "Bataklik",
                "blue-plains": "Mavi Ova",
                sandlands: "Kum Diyari"
            };

            return names[biomeType] || "Bos";
        }

        function setBiomeArt(land, biomeType, color, imagePath) {
            land.style.backgroundColor = color;
            land.style.backgroundImage = imagePath
                ? "linear-gradient(rgba(0,0,0,0.14), rgba(0,0,0,0.42)), url('" + imagePath + "')"
                : "linear-gradient(155deg, " + color + ", #1a252f)";
            land.setAttribute('data-label', getBiomeName(biomeType));
        }

        function placeBiomeOnLand(land, biomeCard) {
            if (!isBiomePhase || !biomeCard) return false;

            const biomeType = biomeCard.getAttribute('data-biome');
            const biomeColor = biomeCard.getAttribute('data-color');
            const biomeImg = biomeCard.getAttribute('data-img');

            land.setAttribute('data-biome', biomeType);
            setBiomeArt(land, biomeType, biomeColor, biomeImg);
            land.querySelector('.card-slot').innerText = getBiomeName(biomeType);

            biomesPlaced = countPlacedBiomes();
            startBattleBtn.disabled = biomesPlaced < 4;
            selectedBiome = null;
            document.querySelectorAll('.biome-card').forEach(function(card) { card.classList.remove('selected-pick'); });

            if (isOnlineMatch) {
                const index = Array.from(document.querySelectorAll('.player-landscape')).indexOf(land);
                sendOnlineEvent("biomePlaced", { index, biome: biomeType, color: biomeColor, img: biomeImg });
            }

            return true;
        }

        function countPlacedBiomes() {
            let placed = 0;
            document.querySelectorAll('.player-landscape').forEach(function(land) {
                if (land.getAttribute('data-biome') !== "none") placed++;
            });
            return placed;
        }

        function renderSlotCard(slot, cardData, isEnemy) {
            slot.innerText = cardData.img ? "" : cardData.name;
            slot.style.backgroundImage = cardData.img ? "url('" + cardData.img + "')" : "linear-gradient(155deg, " + cardData.colorA + ", " + cardData.colorB + ")";
            slot.style.border = isEnemy ? "3px solid #e74c3c" : "2px solid #27ae60";
            slot.setAttribute('data-atk', cardData.atk);
            slot.setAttribute('data-name', cardData.name);
            slot.setAttribute('data-hp', cardData.hp);
            slot.setAttribute('data-ability', cardData.ability);
            slot.setAttribute('data-special', cardData.special || "");
        }

        cards.forEach(function(card) {
            card.addEventListener('dragstart', function() {
                if (!isPlayerTurn || isBiomePhase) return;
                draggedCard = this;
                this.classList.add('dragging');
            });
            card.addEventListener('dragend', function() {
                this.classList.remove('dragging');
                draggedCard = null;
            });
            card.addEventListener('click', function() {
                if (!isPlayerTurn || isBiomePhase) return;
                selectedCard = this;
                cards.forEach(function(item) { item.classList.remove('selected-pick'); });
                this.classList.add('selected-pick');
                showBanner("KART ICIN ALAN SEC");
            });
        });

        slots.forEach(function(slot) {
            slot.addEventListener('dragover', function(e) {
                e.preventDefault();
                if (isPlayerTurn && !isBiomePhase && this.getAttribute('data-atk') === "0") this.classList.add('active');
            });
            slot.addEventListener('dragleave', function() { this.classList.remove('active'); });
            slot.addEventListener('drop', function(e) {
                e.preventDefault();
                this.classList.remove('active');

                placeCardOnSlot(this, draggedCard);
            });
            slot.addEventListener('click', function() {
                placeCardOnSlot(this, selectedCard);
            });
        });

        function placeCardOnSlot(slot, card) {
            if (!isPlayerTurn || isBiomePhase || slot.getAttribute('data-atk') !== "0" || !card) return false;

            const cardReqBiome = card.getAttribute('data-req-biome');
            const targetBiome = slot.parentElement.getAttribute('data-biome');

            if (cardReqBiome !== "any" && cardReqBiome !== targetBiome) {
                const bioName = getBiomeName(cardReqBiome);
                alert("UYUMSUZ BOLGE! Bu kart sadece '" + bioName + "' biomuna yerlestirilebilir.");
                return false;
            }

            const cardCost = parseInt(card.getAttribute('data-cost'));
            const effectiveCost = isCharacterCard(card) && !hasPlacedCharacterCard() ? 0 : cardCost;
            const cardImg = card.getAttribute('data-img');
            const cardAtk = card.getAttribute('data-atk');
            const cardName = card.getAttribute('data-name');
            const cardHp = getCardHp(card);
            const cardAbility = getCardAbility(card);
            const cardSpecial = card.getAttribute('data-special') || "";
            const cardColorA = card.style.getPropertyValue('--card-a') || "#34495e";
            const cardColorB = card.style.getPropertyValue('--card-b') || "#1a252f";

            if (currentMana < effectiveCost) {
                alert("Yeterli Buyu Puanin yok!");
                return false;
            }

            currentMana -= effectiveCost;
            updateManaDisplay();
            const cardData = { name: cardName, img: cardImg, atk: cardAtk, hp: cardHp, ability: cardAbility, special: cardSpecial, colorA: cardColorA, colorB: cardColorB };
            renderSlotCard(slot, cardData, false);
            applyPlacementAbility(card);
            playTone("select");

            if (isOnlineMatch) {
                sendOnlineEvent("cardPlaced", { index: Array.from(slots).indexOf(slot), card: cardData });
            }

            card.remove();
            selectedCard = null;
            draggedCard = null;
            cards.forEach(function(item) { item.classList.remove('selected-pick'); });
            return true;
        }

        function moveNeedle() {
            if (!isWheelActive) return;

            if (movingRight) {
                needlePosition += needleSpeed;
                if (needlePosition >= 98) movingRight = false;
            } else {
                needlePosition -= needleSpeed;
                if (needlePosition <= 0) movingRight = true;
            }

            wheelNeedle.style.left = needlePosition + '%';
            animationFrame = requestAnimationFrame(moveNeedle);
        }

        function hasPlacedCharacterCard() {
            return Array.from(slots).some(function(slot) {
                const special = slot.getAttribute('data-special');
                return !!characterDefs[special];
            });
        }

        function isCharacterCard(card) {
            return !!characterDefs[card.getAttribute('data-special') || ""];
        }

        battleBtn.addEventListener('click', function() {
            if (!isPlayerTurn || isBiomePhase) return;

            if (!hasPlacedCharacterCard()) {
                alert("Oyuna baslamak icin once sahaya bir karakter karti yerlestirmelisin.");
                showBanner("ONCE KARAKTER SEC");
                return;
            }

            currentDamagePool = 0;
            slots.forEach(function(slot) {
                const atk = parseInt(slot.getAttribute('data-atk'));
                if (atk > 0) currentDamagePool += atk;
            });
            currentDamagePool += boardAttackBonus();

            if (currentDamagePool === 0) {
                alert("Sahada saldiracak kart yok! Lutfen once kart yerlestir.");
                return;
            }

            playTone("attack");
            openWheel("attack", currentDamagePool, "SALDIRI! DOKUN!", "#2ecc71");
        });

        wheelOverlay.addEventListener('pointerdown', function() {
            if (!isWheelActive) return;
            isWheelActive = false;

            if (animationFrame) cancelAnimationFrame(animationFrame);

            let finalDamage = 0;
            const isPerfect = needlePosition >= 45 && needlePosition <= 55;
            const isGood = needlePosition >= 35 && needlePosition <= 65;

            if (combatMode === "attack") {
                if (isPerfect) {
                    resultText.innerText = "MUKEMMEL!\n(x2 HASAR)";
                    resultText.style.color = "#2ecc71";
                    finalDamage = currentDamagePool * 2;
                } else if (isGood) {
                    resultText.innerText = "IYI VURUS!";
                    resultText.style.color = "#f1c40f";
                    finalDamage = currentDamagePool;
                } else {
                    resultText.innerText = "ISKALADIN!\n(0 HASAR)";
                    resultText.style.color = "#e74c3c";
                    finalDamage = 0;
                }
                if (isOnlineMatch) {
                    sendOnlineEvent("attack", { damage: finalDamage });
                    isPlayerTurn = false;
                } else {
                    enemyHp = Math.max(0, enemyHp - finalDamage);
                }
            } else {
                if (isPerfect || isGood) {
                    resultText.innerText = "BLOKE EDILDI!\n(0 HASAR)";
                    resultText.style.color = "#3498db";
                    finalDamage = 0;
                } else {
                    resultText.innerText = "SAVUNMA BASARISIZ!";
                    resultText.style.color = "#e74c3c";
                    finalDamage = currentDamagePool;
                }
                playerHp = Math.max(0, playerHp - finalDamage);
                pendingDefendDamage = finalDamage;

                if (finalDamage > 0) {
                    playerHpDisplay.style.color = "red";
                    setTimeout(function() { playerHpDisplay.style.color = "#e74c3c"; }, 400);
                }
            }

            resultText.style.display = "block";
            needleSpeed = Math.min(
                wheelSpeedRange.max,
                needleSpeed + randomBetween(wheelSpeedGrowthRange.min, wheelSpeedGrowthRange.max)
            );

            setTimeout(finishWheelResult, 1500);
        });

        function openWheel(mode, damage, title, color) {
            if (animationFrame) cancelAnimationFrame(animationFrame);

            combatMode = mode;
            currentDamagePool = damage;
            document.getElementById('wheel-title').innerText = title;
            document.getElementById('wheel-title').style.color = color;
            wheelOverlay.style.display = "flex";
            resultText.style.display = "none";
            needlePosition = 0;
            wheelNeedle.style.left = "0%";
            needleSpeed = randomBetween(wheelSpeedRange.min, wheelSpeedRange.max);
            movingRight = true;
            isWheelActive = true;
            moveNeedle();
        }

        function randomBetween(min, max) {
            return min + Math.random() * (max - min);
        }

        function finishWheelResult() {
            wheelOverlay.style.display = "none";
            resultText.style.display = "none";

            enemyHpDisplay.innerText = "HP: " + enemyHp;
            playerHpDisplay.innerText = "HP: " + playerHp;

            if (enemyHp <= 0) {
                const xpDelta = recordMatchResult(true);
                playTone("win");
                alert("TEBRIKLER! Savasi kazandin! +" + xpDelta + " XP");
                location.reload();
                return;
            }

            if (playerHp <= 0) {
                if (isOnlineMatch && combatMode === "defend") {
                    sendOnlineEvent("defendResult", { damageTaken: pendingDefendDamage, hp: playerHp });
                }
                const xpDelta = recordMatchResult(false);
                playTone("lose");
                alert("KAYBETTIN! Rakip seni alt etti! " + xpDelta + " XP");
                location.reload();
                return;
            }

            if (combatMode === "attack") {
                if (isOnlineMatch) {
                    showBanner("ARKADASIN SAVUNUYOR");
                    isPlayerTurn = false;
                    return;
                }
                showBanner("RAKIBIN SIRASI");
                setTimeout(enemyTurn, 1200);
            } else {
                if (isOnlineMatch) {
                    sendOnlineEvent("defendResult", { damageTaken: pendingDefendDamage, hp: playerHp });
                }
                showBanner("SENIN SIRAN");
                isPlayerTurn = true;
                currentMana = (characterDefs[selectedCharacterId] || characterDefs.finn).bonus === "mana" ? 4 : 3;
                updateManaDisplay();
            }
        }

        function enemyTurn() {
            isPlayerTurn = false;
            let played = false;
            let aiDamage = 0;

            enemySlots.forEach(function(slot) {
                if (slot.getAttribute('data-atk') === "0" && !played) {
                    const enemyCard = enemyCreatures[Math.floor(Math.random() * enemyCreatures.length)];
                    slot.innerText = "";
                    slot.style.backgroundImage = "url('" + enemyCard.img + "')";
                    slot.style.border = "3px solid #e74c3c";
                    slot.setAttribute('data-atk', String(enemyCard.atk));
                    slot.setAttribute('data-name', enemyCard.name);
                    slot.setAttribute('data-hp', String(enemyCard.hp));
                    slot.setAttribute('data-ability', "Rakip yaratigi.");
                    played = true;
                }

                const atk = parseInt(slot.getAttribute('data-atk'));
                if (atk > 0) aiDamage += atk;
            });

            const reduction = boardDefenseReduction();
            if (reduction > 0 && aiDamage > 0) {
                aiDamage = Math.max(0, aiDamage - reduction);
                showBanner("SAVUNMA " + reduction + " HASAR AZALTTI");
            }

            setTimeout(function() {
                if (aiDamage > 0) {
                    openWheel("defend", aiDamage, "DUSMAN SALDIRISI!\nBLOKE ET!", "#e74c3c");
                } else {
                    showBanner("SENIN SIRAN");
                    isPlayerTurn = true;
                    currentMana = (characterDefs[selectedCharacterId] || characterDefs.finn).bonus === "mana" ? 4 : 3;
                    updateManaDisplay();
                }
            }, 1000);
        }

        function showBanner(text) {
            turnBanner.innerText = text;
            turnBanner.style.display = "block";
            setTimeout(function() { turnBanner.style.display = "none"; }, 1200);
        }
