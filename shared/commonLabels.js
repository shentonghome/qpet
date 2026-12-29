(function(QPetLocale) {
QPetLocale.register(`
暂停下载|Pause download|ダウンロードを一時停止|다운로드 일시 중지|Pausar descarga|Suspendre le téléchargement
继续下载|Resume download|ダウンロードを再開|다운로드 재개|Reanudar descarga|Reprendre le téléchargement
取消下载|Cancel download|ダウンロードをキャンセル|다운로드 취소|Cancelar descarga|Annuler le téléchargement
网络连接中断，请联网后重试。|Connection lost. Reconnect and try again.|接続が切れました。再接続してお試しください。|연결이 끊겼어요. 다시 연결한 후 시도해 주세요.|Se perdió la conexión. Vuelve a conectarte e inténtalo de nuevo.|Connexion interrompue. Reconnecte-toi et réessaie.
下载不完整，请继续下载。|The file is incomplete. Resume the download.|ファイルが未完成です。ダウンロードを再開してください。|파일이 완전하지 않아요. 다운로드를 재개해 주세요.|El archivo está incompleto. Reanuda la descarga.|Fichier incomplet. Reprends le téléchargement.
空间不足，请腾出空间后重试。|Free up some storage and try again.|空き容量を増やしてから、もう一度お試しください。|공간을 확보한 후 다시 시도해 주세요.|Libera espacio e inténtalo de nuevo.|Libère de l’espace et réessaie.
无法写入文件，请检查下载目录和存储权限。|Can't save the file. Check the downloads folder and storage permissions.|保存できません。ダウンロード先と書き込み権限を確認してください。|저장할 수 없어요. 다운로드 폴더와 저장 권한을 확인해 주세요.|No se pudo guardar. Revisa la carpeta de descargas y los permisos de almacenamiento.|Enregistrement impossible. Vérifie le dossier des téléchargements et les autorisations de stockage.
发行清单或签名校验失败，请重新检查更新。|Release list or signature check failed. Check for updates again.|配布リストまたは署名を確認できません。更新を再確認してください。|배포 목록 또는 서명을 확인하지 못했어요. 업데이트를 다시 확인해 주세요.|No se pudo verificar la lista o la firma. Busca actualizaciones de nuevo.|Impossible de vérifier la liste ou la signature. Recherche à nouveau les mises à jour.
更新包校验失败，请重新下载。|The update didn't pass verification. Download it again.|更新の検証に失敗しました。もう一度ダウンロードしてください。|검증에 실패했어요. 업데이트를 다시 다운로드해 주세요.|El archivo no pasó la verificación. Descárgalo de nuevo.|Échec de la vérification. Télécharge à nouveau le fichier.
系统未能安装更新，请检查安装权限后重试。|Installation failed. Check installation permissions and try again.|インストールできません。許可を確認してもう一度お試しください。|설치할 수 없어요. 설치 권한을 확인하고 다시 시도해 주세요.|No se pudo instalar. Revisa los permisos e inténtalo de nuevo.|Installation impossible. Vérifie les autorisations et réessaie.
系统拒绝了安装，请检查权限后再打开更新包。|Installation blocked. Check permissions and reopen the update.|インストールが拒否されました。権限を確認してから更新を開いてください。|설치가 거부됐어요. 권한을 확인한 후 업데이트를 다시 열어 주세요.|Instalación bloqueada. Revisa los permisos y vuelve a abrir el archivo.|Installation bloquée. Vérifie les autorisations et rouvre le fichier.
下载已暂停。|Download paused.|ダウンロードを一時停止しました。|다운로드를 일시 중지했어요.|Descarga en pausa.|Téléchargement suspendu.
下载中断，已保留进度。|Download interrupted. Your progress is saved.|ダウンロードが中断されました。途中から再開できます。|다운로드가 중단됐어요. 진행 상황을 저장했어요.|Descarga interrumpida. Se guardó el progreso.|Téléchargement interrompu. La progression est enregistrée.
服务器不支持续传，已从头下载。|The server can't resume downloads. Restarting from the beginning.|サーバーが再開に対応していないため、最初からダウンロードします。|서버가 이어받기를 지원하지 않아 처음부터 다운로드해요.|El servidor no admite reanudar la descarga. Se empieza de nuevo.|Le serveur ne gère pas la reprise. Le téléchargement recommence.
文件已变化，已从头下载。|The file changed. Restarting the download.|ファイルが変更されたため、最初からダウンロードします。|파일이 바뀌어 처음부터 다운로드해요.|El archivo ha cambiado. Se reinicia la descarga.|Le fichier a changé. Le téléchargement recommence.
无法使用差分包，已切换到完整包。|The smaller update couldn't be used. Downloading the full package.|差分を使えないため、完全版をダウンロードします。|패치를 사용할 수 없어 전체 파일을 다운로드해요.|No se pudo aplicar el parche. Se descarga el archivo completo.|Correctif inutilisable. Téléchargement du fichier complet.
正在合成更新包…|Rebuilding the update…|更新ファイルを作成中…|업데이트 파일 생성 중…|Reconstruyendo la actualización…|Reconstitution de la mise à jour…
正在下载差分包，合成后将验证完整文件。|Downloading changes. The complete file will be verified.|差分をダウンロード中です。復元後にファイル全体を検証します。|변경 사항을 다운로드 중이에요. 완성된 파일을 검증할게요.|Descargando cambios. Se verificará el archivo completo.|Téléchargement des modifications. Le fichier complet sera vérifié.
关闭此页后会继续下载。|The download will continue if you close this page.|この画面を閉じてもダウンロードは続きます。|이 페이지를 닫아도 다운로드가 계속돼요.|La descarga continuará si cierras esta página.|Le téléchargement continuera si tu fermes cette page.
关于 QPet|About QPet|QPet について|QPet 정보|Acerca de QPet|À propos
正在下载更新 · {0}%|Downloading update · {0}%|更新をダウンロード中 · {0}%|업데이트 다운로드 중 · {0}%|Descargando actualización · {0} %|Téléchargement de la mise à jour · {0} %
更新已下载，随时可以继续。|Update downloaded. Continue anytime.|ダウンロードが完了しました。いつでも再開できます。|다운로드가 끝났어요. 언제든 이어서 진행할 수 있어요.|Actualización descargada. Continúa cuando quieras.|Mise à jour téléchargée. Reprends quand tu veux.
点一下地面，等我下来再玩吧。|Tap the floor so I can hop down and play.|床をタップしてね。降りたら遊ぼう。|바닥을 눌러 줘. 내려가서 놀자.|Toca el suelo para que baje a jugar.|Touche le sol pour que je descende jouer.
在这里陪我玩点别的吧。|Let’s play something else here.|ここでは別の遊びにしよう。|여기서는 다른 놀이를 하자.|Juguemos a otra cosa aquí.|Ici, jouons à autre chose.
嘘，小家伙还在睡呢。|Shh, those little paws are still asleep.|しーっ、まだすやすや眠ってるよ。|쉿, 아직 새근새근 자고 있어요.|Chis, sigue durmiendo.|Chut, notre petite boule de poils dort encore.
等我忙完这件事，好吗？|Can I finish this first?|これが終わるまで待ってくれる？|이거 마칠 때까지 기다려 줄래?|¿Me dejas terminar esto primero?|Tu me laisses finir d’abord ?
让我先歇歇，待会儿再玩。|Let me rest a bit. We can play later.|ちょっと休んでから遊ぼう。|조금 쉬었다가 놀자.|Voy a descansar un poquito. Luego jugamos.|Je me repose un peu et on joue après.
我想先喝口水。|I’d like a sip of water first.|先にお水を飲みたいな。|물부터 한 모금 마시고 싶어.|Primero quiero beber un poco de agua.|J’aimerais boire un peu d’eau d’abord.
肚子咕咕叫啦，先吃点吧。|My tummy’s rumbling. Snack first?|おなかがぐうぐう。先にごはんにしようよ。|배에서 꼬르륵 소리가 나. 먼저 좀 먹을까?|Me rugen las tripas. ¿Comemos algo primero?|Mon ventre gargouille. On grignote d’abord ?
我想安静地陪你一会儿。|I’d like to sit quietly with you for a bit.|もう少しそっとそばにいたいな。|잠깐 조용히 네 곁에 있고 싶어.|Quiero estar a tu lado un ratito en silencio.|J’ai juste envie de rester un peu au calme avec toi.
等一会儿再叫我吧。|Ask me again in a little while.|またあとで誘ってね。|조금 있다가 다시 불러 줘.|Pregúntame otra vez en un ratito.|Redemande-moi tout à l’heure.
这里好舒服，再赖一会儿。|So cozy here. Just a little longer.|ここ、気持ちいいからもうちょっとだけ。|여기 너무 포근해. 조금만 더 있을래.|Qué a gusto estoy aquí. Un ratito más.|On est si bien ici. Encore un tout petit peu.
爪爪想偷个懒。|My paws want a little break.|おててもひと休みしたいな。|내 발도 잠깐 쉬고 싶대.|Mis patitas quieren descansar un poquito.|Mes pattes ont envie d’une petite pause.
等它停下脚步再一起玩吧|Let’s play when those paws are back on the ground|着地したら遊ぼうね|발이 땅에 닿으면 같이 놀아요|Juguemos cuando vuelva al suelo|Jouons dès que ses pattes seront au sol
小小世界|Little World|小さな世界|작은 세계|Pequeño mundo|Petit monde
暂时打不开小小世界，请再试一次|Couldn’t open Little World. Please try again.|小さな世界を開けません。もう一度お試しください|작은 세계를 열 수 없어요. 다시 시도해 주세요.|No se pudo abrir el mundo. Vuelve a intentarlo.|Impossible d’ouvrir Petit monde. Réessaie.
回到桌面|Back to desktop|デスクトップに戻る|바탕화면으로|Volver al escritorio|Retour au bureau
切换窗口大小|Resize window|ウィンドウサイズを切り替え|창 크기 전환|Cambiar tamaño de ventana|Redimensionner la fenêtre
鼠标拖动旋转 · 滚轮缩放 · 中键平移|Drag to orbit · Scroll to zoom · Middle drag to pan|ドラッグで回転 · ホイールで拡大縮小 · 中ボタンで移動|드래그로 회전 · 휠로 확대 · 가운데 버튼으로 이동|Arrastra para girar · Rueda para zoom · Botón central para mover|Glisser pour tourner · Molette pour zoomer · Bouton central pour déplacer
第 {0} 天 · Lv.{1}|Day {0} · Lv.{1}|{0}日目 · Lv.{1}|{0}일 · Lv.{1}|Día {0} · Nv.{1}|Jour {0} · Niv.{1}
喵～主人好呀！|Mew! Hi there!|にゃあ、おかえり！|야옹, 안녕!|¡Miau! ¡Hola!|Miaou, coucou !
汪！主人好呀～|Woof! Hi there!|わん、おかえり！|멍멍, 안녕!|¡Guau! ¡Hola!|Ouaf, coucou !
你回来啦，给你留了个位置。|You're back! I saved you a spot.|おかえり、隣を空けておいたよ。|왔구나! 옆자리를 비워 뒀어.|¡Has vuelto! Te guardé un sitio.|Te revoilà ! Je t’ai gardé une place.
今天是我们认识的第 {0} 天啦！|We've known each other for {0} days!|出会ってから{0}日目だよ！|우리가 만난 지 {0}일이야!|¡Ya llevamos {0} días juntos!|Ça fait déjà {0} jours ensemble !
语言|Language|言語|언어|Idioma|Langue
关闭|Close|閉じる|닫기|Cerrar|Fermer
退出|Quit|終了|종료|Salir|Quitter
取消|Cancel|キャンセル|취소|Cancelar|Annuler
确认|Confirm|決定|확인|Confirmar|Confirmer
确定|OK|OK|확인|Aceptar|Valider
知道了|Got it|わかった|알겠어|Entendido|Compris
已保存|Saved|保存しました|저장됨|Guardado|Enregistré
返回|Back|戻る|뒤로|Volver|Retour
保存|Save|保存|저장|Guardar|Enregistrer
重试|Try again|再試行|다시 시도|Reintentar|Réessayer
设置|Settings|設定|설정|Ajustes|Réglages
暂时不要|Not now|あとで|나중에|Ahora no|Plus tard
男孩|Boy|男の子|남아|Macho|Mâle
女孩|Girl|女の子|여아|Hembra|Femelle
暹罗猫|Siamese|シャム|샴|Siamés|Siamois
英国短毛猫|British Shorthair|ブリティッシュショートヘア|브리티시 쇼트헤어|Británico de pelo corto|British Shorthair
橘猫|Ginger tabby|茶トラ|치즈냥이|Naranjito|Chat roux
美国短毛猫|American Shorthair|アメリカンショートヘア|아메리칸 쇼트헤어|Americano de pelo corto|American Shorthair
哈士奇|Husky|ハスキー|허스키|Husky|Husky
金毛寻回犬|Golden Retriever|ゴールデンレトリバー|골든 리트리버|Golden retriever|Golden retriever
三花猫|Calico|三毛猫|삼색 고양이|Tricolor|Écaille et blanc
奶牛猫|Tuxedo|白黒ハチワレ|턱시도 고양이|Blanco y negro|Chat bicolore
布偶猫|Ragdoll|ラグドール|랙돌|Ragdoll|Ragdoll
德文卷毛猫|Devon Rex|デボンレックス|데본 렉스|Devon rex|Devon rex
比熊犬|Bichon Frise|ビションフリーゼ|비숑 프리제|Bichón frisé|Bichon frisé
边境牧羊犬|Border Collie|ボーダーコリー|보더 콜리|Border collie|Border collie
萨摩耶|Samoyed|サモエド|사모예드|Samoyedo|Samoyède
柴犬|Shiba Inu|柴犬|시바견|Shiba inu|Shiba inu
约克夏|Yorkie|ヨークシャーテリア|요크셔테리어|Yorkshire|Yorkshire
粘人可爱|Snuggly|甘えん坊|애교쟁이|Mimoso|Câlin
高傲优雅|Dignified|気品たっぷり|도도한 매력|Elegante|Élégant
贪吃慵懒|Snack lover|食いしん坊|느긋한 먹보|Glotón|Gourmand
机灵调皮|Cheeky|いたずらっ子|장난꾸러기|Travieso|Espiègle
帅气又憨憨|Goofball|おとぼけ|엉뚱한 멋쟁이|Gracioso|Farfelu
聪明热情|Eager|人なつっこい|다정다감|Entusiasta|Enthousiaste
爱美黏人|Little diva|おしゃれ好き|멋쟁이|Coqueta|Coquette
聪明搞怪|Prankster|お調子者|개구쟁이|Bromista|Farceur
安静慢热|Soft-spoken|おっとり|차분한 성격|Sereno|Discret
好奇敏捷|Inquisitive|好奇心旺盛|호기심 가득|Curioso|Curieux
爱撒娇|Cuddly|くっつき虫|어리광쟁이|Cariñoso|Tendre
专注体贴|Watchful|気配り上手|섬세한 관찰자|Atento|Attentif
耐心温暖|Gentle|やさしい|느긋하고 따뜻함|Amable|Tout doux
独立傲娇|Independent|ツンデレ|새침데기|Independiente|Indépendant
自信精致|Dapper|おすまし|당당한 멋쟁이|Con estilo|Chic
泰国王宫|Thai Palace|タイ王宮|태국 왕궁|Palacio de Tailandia|Palais de Thaïlande
英伦宫苑|Royal Gardens|英国の王立庭園|영국 왕실 정원|Jardines reales|Jardins royaux
江南花田|Jiangnan Fields|江南の花畑|강남 꽃밭|Campos de Jiangnan|Champs du Jiangnan
美洲牧场|Prairie Farm|草原の牧場|초원 목장|Granja en la pradera|Ferme des prairies
极光雪谷|Aurora Valley|オーロラの谷|오로라 골짜기|Valle de la aurora|Vallée boréale
高地湖畔|Highland Loch|高原の湖|고원의 호수|Lago de las Highlands|Lac des Highlands
海边风铃|Seaside Chimes|海辺の風鈴|바닷가 풍경|Campanas del mar|Carillon marin
月光书店|Moonlit Books|月明かり書店|달빛 서점|Librería lunar|Librairie de lune
云上花房|Cloud Garden|雲の上の温室|구름 위 온실|Jardín de nubes|Jardin des nuages
风车海岬|Windmill Point|風車の岬|풍차 곶|Cabo del molino|Cap du moulin
奶油甜点铺|Pastry Shop|お菓子屋さん|디저트 가게|Pastelería|Pâtisserie
牧羊山谷|Shepherd’s Valley|羊飼いの谷|양치기의 골짜기|Valle del pastor|Vallée du berger
初雪营地|First Snow|初雪のキャンプ|첫눈 캠프|Primera nieve|Première neige
枫叶茶庭|Maple Teahouse|紅葉の茶庭|단풍 찻집|Casa de té|Jardin des érables
丝带小镇|Ribbon Town|リボンの町|리본 마을|Villa Lazo|Ville aux rubans
`);


QPetLocale.register(`
跳过开箱|Skip|スキップ|건너뛰기|Omitir|Passer
铲屎|Clean|掃除|청소|Limpiar|Nettoyer
便便还没铲，点击铲屎|Tap to clean up|タップで掃除|눌러서 청소|Toca para limpiar|Touche pour nettoyer
伙伴互动菜单|Play & care|遊びとお世話|놀이와 돌봄|Juegos y cuidados|Jeux et soins
和我说说话…|Talk to me…|話しかけて…|말해 줘…|Háblame…|Parle-moi…
发送|Send|送信|보내기|Enviar|Envoyer
切换到键盘|Use keyboard|キーボードに切り替え|키보드로 전환|Usar teclado|Clavier
切换到语音|Use voice|音声に切り替え|음성으로 전환|Usar voz|Mode vocal
请检查麦克风权限或是否被占用|Check microphone access or whether it is busy|マイクの権限と使用状況を確認してください|마이크 권한과 사용 상태를 확인하세요|Revisa el permiso y el uso del micrófono|Vérifiez la disponibilité du microphone
离线听写启动失败，请检查可用空间|Offline dictation failed. Check free space.|空き容量を確認してください|저장 공간을 확인하세요|Comprueba el espacio disponible|Vérifiez l’espace disponible
听写|Dictate|音声入力|받아쓰기|Dictar|Dicter
卡槽 +1|Place +1|お部屋 +1|자리 +1|Plaza +1|Place +1
按住说话，松开发送|Hold to talk, release to send|押して話し、離して送信|눌러서 말하고 떼면 전송|Mantén para hablar, suelta para enviar|Maintiens pour parler, relâche pour envoyer
可使用系统输入法的听写功能|Use system dictation|端末の音声入力を使ってね|기기 받아쓰기를 사용하세요|Usa el dictado del sistema|Utilise la dictée du système
正在听 · 滑出取消|Listening · Slide off to cancel|聞いてるよ・外へ滑らせて中止|듣는 중 · 밖으로 밀어 취소|Escuchando · Desliza para cancelar|J’écoute · Glisse pour annuler
松开发送 · 滑出取消|Release to send · Slide off to cancel|離して送信・外へ滑らせて中止|떼면 전송 · 밖으로 밀어 취소|Suelta para enviar · Desliza para cancelar|Relâche pour envoyer · Glisse pour annuler
正在识别…|Transcribing…|変換中…|인식 중…|Transcribiendo…|Transcription…
已取消发送|Cancelled|送信を中止|전송 취소|Cancelado|Envoi annulé
它正在回应…|Thinking…|お返事中…|답하는 중…|Pensando…|Réflexion…
这句话太长了，请分开说|Try a shorter phrase|短く話してね|더 짧게 말해 줘|Prueba algo más corto|Essaie plus court
没有听清，请再说一次|I missed that. Try again.|もう一度言ってね|다시 말해 줘|Repite, por favor|Tu peux répéter ?
听写已结束，请再试一次|Dictation timed out. Try again.|時間切れです。もう一度どうぞ|시간이 지났어요. 다시 시도해요|Se agotó el tiempo|Délai dépassé
听写暂时不可用，请用键盘输入|Dictation unavailable. Try typing.|音声入力が使えません。文字で入力してください|받아쓰기 불가. 키보드를 사용하세요|Dictado no disponible. Usa el teclado.|Dictée indisponible. Utilise le clavier.
心情|Mood|気分|기분|Ánimo|Humeur
饱食|Food|満腹|포만|Saciedad|Satiété
水分|Water|水分|수분|Agua|Eau
健康|Health|健康|건강|Salud|Santé
清洁|Hygiene|清潔|청결|Higiene|Propreté
精力|Energy|元気|기력|Energía|Énergie
亲密度|Bond|絆|친밀도|Vínculo|Lien
吃饭|Meal|ごはん|식사|Comida|Repas
喂食|Feed|ごはん|먹이|Comida|Repas
喝水|Water|お水|물|Agua|Eau
洗澡|Bath|お風呂|목욕|Baño|Bain
看病|Vet|診察|진료|Veterinario|Véto
玩耍|Play|遊び|놀이|Juego|Jeu
陪玩|Play|遊ぶ|놀기|Jugar|Jouer
睡觉|Sleep|睡眠|잠자기|Dormir|Dormir
叫醒|Wake|起こす|깨우기|Despertar|Réveil
摸摸|Pet|なでる|쓰담|Caricia|Caresse
击掌|High five|タッチ|하이파이브|Choca|Tape là
握手|Paw|お手|손|Pata|Patte
击个掌|High five!|ハイタッチしよう|하이파이브 해 줘|¡Choca esos cinco!|Tape dans ma patte !
握握手|Shake paws|おててを握ろう|손잡아 줘|Dame la patita|Donne la patte
接住玩具|Catch the toy|おもちゃをキャッチ|장난감을 받아 줘|Atrapa el juguete|Attrape le jouet
打开喂饭菜单|Open the food menu|ごはんのメニューを開く|밥 주기 메뉴 열기|Abrir el menú de comida|Ouvrir le menu des repas
打开喝水菜单|Open the water menu|お水のメニューを開く|물 주기 메뉴 열기|Abrir el menú de agua|Ouvrir le menu d’eau
拜拜|Wish|ごあいさつ|인사|Saludo|Salut
小窝|Home|おうち|보금자리|Hogar|Foyer
聊天|Chat|お話|대화|Charlar|Parler
盖毯子|Tuck in|毛布|이불|Tapar|Border
小毛球|Yarn|毛糸玉|털실|Ovillo|Pelote
不倒鸭|Duck|アヒル|오리|Patito|Canard
纸箱|Box|箱|상자|Caja|Boîte
逗猫棒|Wand|猫じゃらし|낚싯대|Varita|Canne
飞盘|Disc|ディスク|원반|Disco|Disque
不戴项圈|No collar|首輪なし|목걸이 없음|Sin collar|Sans collier
素色项圈|Plain collar|無地の首輪|단색 목걸이|Collar sencillo|Collier uni
小金铃|Gold bell|金の鈴|금방울|Cascabel|Grelot
弯月|Crescent|三日月|초승달|Luna|Croissant
小鱼|Fish|お魚|물고기|Pez|Poisson
星星|Star|星|별|Estrella|Étoile
四叶花|Clover|四つ葉|네잎 꽃|Trébol|Trèfle
骨头|Bone|骨|뼈|Hueso|Os
珍珠红坠|Pearls and ruby|真珠とルビー|진주와 루비|Perlas y rubí|Perles et rubis
星海蓝宝石|Starlit sapphire|星海のサファイア|별빛 사파이어|Zafiro estrellado|Saphir étoilé
琥珀蜜蜂|Amber bee|琥珀のミツバチ|호박 꿀벌|Abeja de ámbar|Abeille d’ambre
珍珠山茶|Pearl camellia|真珠の椿|진주 동백꽃|Camelia de perlas|Camélia de perles
琉璃蝶结|Crystal butterfly|ガラスの蝶|유리 나비|Mariposa de cristal|Papillon de cristal
月光小冠|Moonlit tiara|月光のティアラ|달빛 왕관|Tiara de luna|Diadème de lune
蝴蝶结|Bow|リボン|리본|Lazo|Nœud
小雏菊|Daisy|デイジー|데이지|Margarita|Marguerite
雏菊花冠|Daisy crown|デイジーの花冠|데이지 화관|Corona de flores|Couronne fleurie
不戴头饰|No headwear|髪飾りなし|장식 없음|Sin adorno|Sans ornement
停止|Stop|停止|중지|Parar|Arrêter
换一声|Another|もう一声|다른 소리|Otra|Encore
`);


QPetLocale.register(`
授权后请重新按住说话|Grant access, then hold again|許可したらもう一度長押し|허용 후 다시 꾹 누르세요|Permite el acceso y vuelve a pulsar|Autorise puis maintiens à nouveau
本机识别不可用，可在输入框按 Win + H 听写|Local voice unavailable. Try Win + H.|端末で認識できません。Win + H をお試しください。|로컬 음성 인식 불가. Win + H를 눌러 보세요.|Sin voz local. Prueba Win + H.|Dictée locale indisponible. Essaie Win + H.
本机识别不可用，可使用系统听写|Local voice unavailable. Try system dictation.|端末の音声入力をお試しください|시스템 받아쓰기를 사용하세요|Prueba el dictado del sistema|Essaie la dictée du système
本机听写不可用，请用键盘输入|Dictation unavailable. Try typing.|音声入力不可。文字で入力してください|받아쓰기 불가. 키보드를 사용하세요|Usa el teclado|Utilise le clavier
未发现本机听写服务，可使用输入法听写|Try dictating from your keyboard|キーボードの音声入力をお試しください|키보드 음성 입력을 사용하세요|Prueba el dictado del teclado|Essaie la dictée du clavier
本机听写暂时不可用|Dictation unavailable|音声入力は使えません|받아쓰기 불가|Dictado no disponible|Dictée indisponible
缺少当前语言的语音包，请用键盘输入|Speech pack missing. Try typing.|音声パックがありません。文字で入力してください|음성 팩이 없어요. 키보드를 사용하세요|Falta el paquete de voz. Usa el teclado.|Pack vocal absent. Utilise le clavier.
请按住说完再松开|Hold until you finish speaking|話し終わるまで押してください|다 말할 때까지 눌러 주세요|Mantén hasta terminar|Maintiens jusqu’à la fin
未获得录音权限，可继续打字|No mic access. Try typing.|マイクが許可されていません。文字でどうぞ|마이크 권한 없음. 키보드를 사용하세요|Sin micrófono. Usa el teclado.|Micro non autorisé. Utilise le clavier.
没有听清，请再试试或用键盘输入|Try again or type a message|もう一度話すか入力してね|다시 말하거나 입력해 줘|Repite o escribe|Répète ou écris
`);


QPetLocale.register(`
手|Hand|手|손|Mano|Main
道具|Tools|道具|도구|Objetos|Objets
请伙伴回来|Bring back|呼び戻す|다시 부르기|Volver|Faire revenir
收在屏幕边缘 · 勿扰|Tuck away · Quiet|端に隠す|가장자리에 숨기기|Ocultar al borde|Masquer au bord
显示 / 隐藏|Show / hide|表示 / 非表示|표시 / 숨김|Mostrar / ocultar|Afficher / masquer
聊天…|Chat…|お話…|대화…|Charlar…|Discuter…
状态面板|Pet status|ステータス|친구 상태|Estado|État
设置…|Settings…|設定…|설정…|Ajustes…|Réglages…
置顶显示|Always on top|常に手前に表示|항상 위에|Siempre encima|Toujours au premier plan
鼠标穿透（悬停宠物/按钮时可点）|Click through outside pet and controls|仲間とボタンの外はクリックを通す|친구와 버튼 밖 클릭 통과|Pasar clics fuera de la mascota|Laisser passer les clics hors des contrôles
打开数据目录|Open data folder|データフォルダー|데이터 폴더 열기|Abrir datos|Ouvrir les données
退出 QPet|Quit QPet|QPet を終了|QPet 종료|Salir de QPet|Quitter QPet
调试|Debug|デバッグ|디버그|Pruebas|Débogage
显示调试面板|Debug panel|デバッグ表示|디버그 패널|Panel de pruebas|Panneau de débogage
显示帧率与缩放|Show FPS & scale|FPSと倍率を表示|FPS와 배율 표시|Ver FPS y escala|FPS et échelle
动作调试…|Motion lab…|動作テスト…|동작 테스트…|Probar gestos…|Tester les gestes…
结束动作预览|Stop preview|プレビュー終了|미리 보기 종료|Salir|Terminer l’aperçu
伙伴状态|Pet status|ステータス|친구 상태|Estado|État
毛线球|Yarn|毛糸|털실|Ovillo|Pelote
轻点选择 · 点中间收起|Tap to pick · Center to close|タップで選択・中央で閉じる|선택하기 · 가운데로 닫기|Elige · Centro para cerrar|Choisis · Centre pour fermer
滑到外圈 · 松开选择|Slide out · Release to pick|外側へ滑らせて選ぶ|밀어서 선택 · 놓기|Desliza y suelta|Glisse et relâche
松开执行|Release to use|離して使う|놓아서 사용|Suelta para usar|Relâche pour utiliser
和你把球拨来拨去，接了 {0} 次|We played catch · {0} catches|一緒にボールを転がして {0} 回キャッチ|같이 공놀이하며 {0}번 받았어요|Jugamos a la pelota · {0} recepciones|On a joué à la balle · {0} réceptions
和主人玩完了球|Finished playing catch together|一緒にボール遊びをしたよ|함께 공놀이를 했어요|Terminamos de jugar a la pelota|On a fini de jouer à la balle
拨动球|Flick the ball|ボールを転がす|공 굴리기|Mover la pelota|Pousser la balle
收起|Close|閉じる|접기|Cerrar|Fermer
互动|Play|遊ぶ|놀기|Jugar|Jouer
喂饭|Feed|ごはん|밥|Comida|Repas
悬浮小窗|Floating pet|フロート表示|플로팅|Ventana flotante|Mode flottant
放大|Larger|拡大|확대|Ampliar|Agrandir
缩小|Smaller|縮小|축소|Reducir|Réduire
回小窝|Go home|戻る|집으로|Ir a casa|Rentrer
关闭悬浮|Close|終了|닫기|Cerrar|Fermer
相伴第 {0} 天 · 默契 Lv.{1}|Day {0} · Lv.{1}|{0}日目 · 絆 Lv.{1}|{0}일 · Lv.{1}|Día {0} · Nv.{1}|Jour {0} · Niv.{1}
收毯|Uncover|めくる|이불 걷기|Destapar|Retirer
盖毯|Tuck in|毛布|이불|Tapar|Border
拜年|Wish|ご挨拶|세배|Saludo|Salut
呼噜|Purr|ゴロゴロ|골골|Ronrón|Ronron
结束陪伴|Stop|おしまい|그만|Terminar|Fin
15 分钟|15 min|15 分|15분|15 min|15 min
一直听|Loop|ずっと|계속|Siempre|En boucle
窗景|Scene|窓辺|창가|Vista|Vue
雨窗|Rain|雨|비|Lluvia|Pluie
炉火|Fire|暖炉|난로|Fuego|Feu
取消邀请|Cancel invite|招待を取消|초대 취소|Cancelar|Annuler
送朋友回家|Say goodbye|お見送り|배웅|Despedir|Au revoir
邀请朋友来玩|Invite a friend|仲間を招待|친구 초대|Invitar|Inviter
在线|Online|接続|연결|En línea|En ligne
本地|Local|端末|로컬|Local|Local
待机|Idle|待機|대기|Espera|Attente
接管|Local|代行|대신|Local|Local
最近一次模型响应正常|Last AI request succeeded|前回のAI応答は正常|최근 AI 응답 정상|IA disponible|IA disponible
当前使用本地陪伴|Playing offline|ローカルで動作中|로컬 모드|En local|En local
已启用模型，等待成功响应|Waiting for AI|AI応答待ち|AI 응답 대기|Esperando a la IA|En attente de l’IA
模型暂不可用，正在本地陪伴|AI unavailable, playing offline|AIは一時休止中|AI 연결 불가, 로컬 모드|Sin IA, modo local|IA indisponible, mode local
第 {0} 个卡槽已解锁|Place {0} unlocked|お部屋 {0} 解放|{0}번째 자리 열림|Plaza {0} abierta|Place {0} débloquée
已满级|Max|最大|최대|Máx.|Max.
`);
// Mobile status, care and age. A pet's name is inserted in a separate, untranslated node.
QPetLocale.register(`
幼年|Young|幼少期|아기|Pequeño|Petit
少年|Adolescent|成長期|청소년기|Juvenil|Adolescent
成年|Adult|成体|성년기|Adulto|Adulte
成熟|Mature|円熟期|성숙기|Maduro|Mature
初相识|Just met|出会ったばかり|첫 만남|Primer encuentro|Nouvelle rencontre
好朋友|Good friends|仲良し|좋은 친구|Buenos amigos|Bons amis
很信任你|Trusts you|すっかり信頼|깊은 신뢰|Confía en ti|En confiance
默契搭档|Inseparable|最高の相棒|찰떡 단짝|Inseparables|Inséparables
陪伴者 Lv.{0}|Keeper Lv.{0}|飼い主 Lv.{0}|보호자 Lv.{0}|Cuidador Nv.{0}|Gardien Niv.{0}
{0} / {1} 经验|{0} / {1} XP|経験値 {0} / {1}|경험치 {0} / {1}|{0} / {1} EXP|{0} / {1} XP
相识第 {0} 天 · {1}|Day {0} · {1}|出会って{0}日目 · {1}|만난 지 {0}일 · {1}|Día {0} · {1}|Jour {0} · {1}
已盖毯|Tucked in|毛布の中|이불 속|Con manta|Sous la couverture
睡梦中|Asleep|すやすや|자는 중|Durmiendo|En plein rêve
{0} · 舒适度 {1}|{0} · Comfort {1}|{0} · 快適度 {1}|{0} · 편안함 {1}|{0} · Comodidad {1}|{0} · Confort {1}
心情 {0}|Mood {0}|気分 {0}|기분 {0}|Ánimo {0}|Humeur {0}
饱食 {0}|Fullness {0}|満腹度 {0}|포만감 {0}|Saciedad {0}|Satiété {0}
水分 {0}|Hydration {0}|水分 {0}|수분 {0}|Hidratación {0}|Hydratation {0}
生病了，需要看病 💊|Feeling ill. Time for a vet visit 💊|体調が悪そう。病院へ行こう 💊|아파요. 병원에 가야 해요 💊|No se siente bien. Al veterinario 💊|Un petit tour chez le vétérinaire s’impose 💊
身体很虚弱，快生病了…|Feeling weak. I could use a little care…|元気がないみたい。そばにいてね…|기운이 없어요. 돌봐 주세요…|Me faltan fuerzas. ¿Me cuidas un poco?|Je me sens faible. Prends soin de moi…
好困…精力不足|So sleepy… I need a rest.|眠いな…少し休みたい|졸려요. 조금 쉴래요.|Tengo sueño. Necesito descansar.|J’ai sommeil… Une petite pause ?
便便太久没铲了，快铲掉吧 💩|Time to scoop the poop 💩|そろそろうんちを片付けよう 💩|이제 배변을 치울 시간이에요 💩|Toca recoger la caca 💩|Il est temps de ramasser la crotte 💩
便便还没铲（已 {0} 小时），点击铲屎|Cleanup overdue by {0} h. Tap to scoop.|うんちをしてから{0}時間。タップしてお掃除|배변 후 {0}시간. 눌러서 치워 주세요.|Han pasado {0} h. Toca para limpiar.|Ça fait {0} h. Touche pour ramasser.
第 {0} 步，共 {1} 步|Step {0} of {1}|全{1}ステップの{0}番目|{1}단계 중 {0}번째|Paso {0} de {1}|Étape {0} sur {1}
已盖毯 · 舒适度 {0}|Tucked in · Comfort {0}|毛布の中 · 快適度 {0}|이불 속 · 편안함 {0}|Con manta · Comodidad {0}|Sous la couverture · Confort {0}
今天|Today|今日|오늘|Hoy|Aujourd’hui
昨天|Yesterday|昨日|어제|Ayer|Hier
生日 {0}|Birthday {0}|誕生日 {0}|생일 {0}|Cumpleaños {0}|Anniversaire le {0}
相识 {0} 天|Day {0}|出会って{0}日目|만난 지 {0}일|Día {0}|Jour {0}
见过 1 天|1 day together|一緒に過ごした日数 1日|함께한 날 1일|1 día juntos|1 jour ensemble
见过 {0} 天|{0} days together|一緒に過ごした日数 {0}日|함께한 날 {0}일|{0} días juntos|{0} jours ensemble
距离下一级还差 1 点|1 point to the next level|次のレベルまであと1点|다음 레벨까지 1점|Falta 1 punto para subir de nivel|Encore 1 point avant le prochain niveau
默契 Lv.{0} · 1 点|Bond Lv.{0} · 1 pt|絆 Lv.{0} · 1 点|교감 Lv.{0} · 1점|Vínculo Nv.{0} · 1 pt|Lien Niv.{0} · 1 pt
累计相伴 1 天|1 day together|一緒に過ごした日数 1日|함께한 날 1일|1 día juntos|1 jour ensemble
今天是我们认识的第 1 天啦！|Our first day together!|今日は出会いの日だね！|오늘부터 함께예요!|¡Nuestro primer día juntos!|C’est notre premier jour ensemble !
今天是我们认识的第 {0} 天啦！|Day {0} together!|出会って{0}日目だよ！|만난 지 {0}일째예요!|¡Ya llevamos {0} días juntos!|Déjà {0} jours ensemble !
保存选择后，就从今天开始记吧。|Save your choice to start our diary today.|選んで保存したら、今日から記録しよう。|저장하면 오늘부터 일기를 쓸 수 있어요.|Guarda tu elección para empezar el diario hoy.|Enregistre ton choix pour commencer notre journal.
脑袋|head|頭|머리|la cabeza|la tête
耳朵|ears|耳|귀|las orejas|les oreilles
下巴|chin|あご|턱|la barbilla|le menton
后背|back|背中|등|el lomo|le dos
尾巴根|base of my tail|しっぽの付け根|꼬리 쪽|la base de la cola|la base de la queue
肚皮|belly|おなか|배|la barriga|le ventre
爪子|paws|前足|발|las patas|les pattes
尾巴|tail|しっぽ|꼬리|la cola|la queue
最喜欢摸{0}。|I love it when you pet my {0}.|{0}をなでてもらうのが大好き。|쓰다듬어 주면 가장 좋은 곳은 {0}!|Me encanta que me acaricies {0}.|J’adore quand tu me caresses {0}.
试着问我「喜欢摸哪里」或「还记得我们吗」。|Try asking “Where do you like being petted?” or “Do you remember us?”|「どこをなでてほしい？」や「私たちのこと覚えてる？」と聞いてね。|“어디를 쓰다듬어 줄까?” 또는 “우리 기억나?”라고 물어보세요.|Pregúntame «¿Dónde te gusta que te acaricie?» o «¿Te acuerdas de nosotros?».|Essaie de me demander « Où aimes-tu les caresses ? » ou « Tu te souviens de nous ? ».
已养成：{0}。|Little routines we share – {0}.|ふたりの日課は{0}。|함께하는 습관은 {0}.|Ya tenemos nuestras costumbres – {0}.|Nos petites habitudes – {0}.
你们的小默契是{0}。|Our little ritual is {0}.|ふたりだけの合図は{0}。|우리만의 약속은 {0}.|Nuestro pequeño ritual es {0}.|Notre rituel à nous, c’est {0}.
慢眨眼后贴贴|a slow blink and a cuddle|ゆっくりまばたきしてからすり寄ること|천천히 눈을 깜빡이고 다가가기|un parpadeo lento y un mimo|un lent clignement des yeux suivi d’un câlin
摇尾后递爪|a tail wag and a paw in your hand|しっぽを振ってからのお手|꼬리를 흔들고 앞발 내밀기|mover la cola y darte la pata|remuer la queue et donner la patte
期待陪玩|waiting for playtime|遊びの時間を待つこと|놀이 기다리기|esperar la hora de jugar|attendre l’heure de jouer
主动击掌|asking for a high five|自分からハイタッチ|먼저 하이파이브 하기|pedir que choquemos la pata|tendre la patte
抬下巴等摸|lifting my chin for scratches|あごを上げてなでてもらうこと|턱 내밀기|levantar la barbilla para pedir mimos|lever le menton pour une caresse
睡前索摸|asking for bedtime pets|寝る前に甘えること|자기 전 쓰다듬어 달라고 하기|pedir mimos antes de dormir|réclamer un câlin avant de dormir
安静陪工作|keeping you company at work|仕事中にそっと寄り添うこと|일할 때 조용히 곁에 있기|acompañarte mientras trabajas|rester près de toi quand tu travailles
饭后休息|resting after meals|食後のひと休み|밥 먹고 쉬기|descansar después de comer|se reposer après les repas
早晨问好|morning greetings|朝のごあいさつ|아침 인사|saludarnos al despertar|se dire bonjour le matin
`);
// Profile, adoption, care notifications and transfer prompts.
QPetLocale.register(`
https://服务地址/v1|https://example.com/v1|https://example.com/v1|https://example.com/v1|https://example.com/v1|https://example.com/v1
输入年月日（如 2000-02-14）或只填月日（02-14），也可以连续输入数字。按设备当地日期庆祝。|Use YYYY-MM-DD or MM-DD. Digits alone work too. We celebrate on your device’s local date.|年も含めて2000-02-14、または月日だけで02-14。数字だけでも入力できます。端末の現地日付でお祝いします。|2000-02-14 또는 02-14로 입력하세요. 숫자만 입력해도 됩니다. 기기의 현지 날짜에 맞춰 축하해요.|Usa AAAA-MM-DD o MM-DD, con o sin guiones. Celebramos según la fecha local del dispositivo.|Saisis AAAA-MM-JJ ou MM-JJ, avec ou sans tirets. On fête ce jour à la date locale de l’appareil.
初遇时区 {0}|First met in {0}|出会った時のタイムゾーン {0}|처음 만난 시간대 {0}|Zona del primer encuentro {0}|Fuseau de la rencontre {0}
已按旧档相识时间推算，可以校正。|Estimated from an older save. You can adjust it.|以前のセーブから推定しました。変更できます。|이전 저장 기록으로 추정했어요. 수정할 수 있어요.|Fecha estimada a partir de una partida anterior. Puedes corregirla.|Date estimée depuis une ancienne sauvegarde. Tu peux la corriger.
请填写有效生日，不能晚于今天|Enter a valid birthday no later than today.|今日以前の正しい誕生日を入力してください。|오늘까지의 유효한 생일을 입력하세요.|Introduce una fecha de nacimiento válida que no sea futura.|Saisis une date de naissance valide qui ne soit pas dans le futur.
当我说正在开会时|When I say I’m in a meeting|「会議中」と言ったら|회의 중이라고 말하면|Cuando diga que estoy en una reunión|Quand je dis que je suis en réunion
减少主动邀请|Ask less often for|お誘いを控えるもの|먼저 요청하는 빈도 줄이기|Pedir con menos frecuencia|Proposer moins souvent
还在慢慢熟悉你。试着告诉它「开会时别叫，趴着陪我就好」。|Still getting to know you. Try saying “When I’m in a meeting, lie down quietly beside me.”|少しずつ仲良くなっているよ。「会議中は鳴かずにそばで伏せてね」と話してみよう。|아직 알아 가는 중이에요. “회의 중에는 짖거나 울지 말고 옆에 누워 있어 줘”라고 말해 보세요.|Aún os estáis conociendo. Prueba a decir «En las reuniones, túmbate a mi lado en silencio».|Vous apprenez à vous connaître. Essaie de dire « Pendant mes réunions, allonge-toi près de moi en silence ».
开会时安静趴下|Lies down during meetings|会議中は静かに伏せる|회의 중 조용히 엎드리기|Se tumba en las reuniones|Se couche pendant les réunions
开会时安静坐好|Sits quietly during meetings|会議中は静かに座る|회의 중 조용히 앉기|Se sienta en silencio en las reuniones|Reste assis en réunion
开会时安静收起爪子|Tucks in paws during meetings|会議中は香箱座り|회의 중 발 모으고 쉬기|Recoge las patitas en las reuniones|Replie ses pattes en réunion
少邀请击掌|Asks for fewer high fives|ハイタッチを控えめに|하이파이브 덜 요청하기|Pide menos choques de pata|Demande moins de « tape là »
少邀请摸摸|Asks for fewer pets|なでてのおねだりを控えめに|쓰다듬기 덜 요청하기|Pide menos mimos|Réclame moins de caresses
少邀请玩耍|Asks to play less often|遊びのお誘いを控えめに|놀이 덜 요청하기|Pide jugar menos a menudo|Propose moins souvent de jouer
早上|in the morning|朝|아침|por la mañana|le matin
白天|during the day|昼間|낮|durante el día|en journée
傍晚|in the evening|夕方|저녁|al atardecer|le soir
忙完后|after work|忙しい時間のあと|일이 끝난 후|al terminar de trabajar|après le travail
{0}容易回应击掌|You often return a high five {0}|{0}はハイタッチが好評|{0}에 하이파이브를 잘 받아 줘요|Sueles chocar la pata {0}|Tu réponds souvent au « tape là » {0}
{0}容易回应摸摸|You often stop for pets {0}|{0}はなでてもらいやすい|{0}에 자주 쓰다듬어 줘요|Sueles dar caricias {0}|Tu fais souvent des caresses {0}
{0}容易回应玩耍|You often play together {0}|{0}は遊んでもらいやすい|{0}에 자주 놀아 줘요|Soléis jugar {0}|Vous jouez souvent {0}
开启时需要系统通知权限。|Allow notifications on this device to receive care reminders.|お知らせを受け取るには端末の通知を許可してください。|돌봄 알림을 받으려면 기기 알림을 허용하세요.|Activa las notificaciones del dispositivo para recibir avisos.|Autorise les notifications de l’appareil pour recevoir les rappels.
点通知后可以选择照顾方式。|Tap a reminder to choose how to help.|通知をタップしてお世話を選べます。|알림을 누르면 돌봄 방법을 고를 수 있어요.|Toca un aviso para elegir cómo ayudar.|Touche le rappel pour choisir un soin.
未能开启。请在系统设置中允许 QPet 发送通知。|Allow QPet notifications in system settings and try again.|端末の設定でQPetの通知を許可してから、もう一度お試しください。|시스템 설정에서 QPet 알림을 허용하고 다시 시도하세요.|Permite las notificaciones de QPet en los ajustes del sistema.|Autorise les notifications de QPet dans les paramètres du système.
已关闭悬浮陪伴|Floating pet turned off|フロート表示をオフにしました|플로팅 표시를 껐어요|Mascota flotante desactivada|Affichage flottant désactivé
只能切换到已领养的伙伴|You can only switch to a pet you’ve adopted.|お迎え済みの子だけに切り替えられます。|입양한 친구로만 전환할 수 있어요.|Solo puedes cambiar a una mascota adoptada.|Tu peux seulement choisir un compagnon déjà adopté.
领养已保存，请重新打开设置查看|Adoption saved. Reopen settings to see it.|お迎えを保存しました。設定を開き直すと確認できます。|입양을 저장했어요. 설정을 다시 열어 확인하세요.|Adopción guardada. Vuelve a abrir los ajustes.|Adoption enregistrée. Rouvre les réglages.
当前设备没有可用的声音输出|No audio output available|音声を出力できません|오디오 출력 장치가 없어요|No hay salida de audio disponible|Aucune sortie audio disponible
暂时无法播放音乐|Music is unavailable right now|音楽を再生できません|음악을 재생할 수 없어요|La música no está disponible|Musique indisponible
暂时无法播放，请检查声音设置|Can’t play audio. Check your sound settings.|音声設定をご確認ください。|재생할 수 없어요. 소리 설정을 확인하세요.|No se puede reproducir. Revisa los ajustes de sonido.|Lecture impossible. Vérifie les réglages audio.
正在试听《{0}》|Previewing “{0}”|「{0}」を試聴中|‘{0}’ 미리 듣는 중|Escuchando «{0}»|Extrait de « {0} »
停止试听|Stop preview|試聴を停止|미리 듣기 중지|Detener muestra|Arrêter l’extrait
看一看|Take a look|見てみる|살펴보기|Echar un vistazo|Jeter un œil
要接「{0}」回家吗？这份备份里有 {1} 只伙伴。请只恢复自己的备份。|Bring {0} home? Pets in this backup – {1}. Restore only your own backups.|「{0}」をお迎えしますか？このバックアップには{1}匹います。自分のデータだけを復元してください。|‘{0}’ 친구를 집에 데려올까요? 이 백업에는 {1}마리가 있어요. 본인의 백업만 복원하세요.|¿Traer a {0} a casa? Mascotas en esta copia – {1}. Restaura solo tus propias copias.|Accueillir {0} ? Cette sauvegarde contient {1} compagnon(s). Ne restaure que tes propres sauvegardes.
请选取从 QPet 小窝导出的完整 JSON 文件。这里还没有写入任何内容。|Select the complete JSON backup exported by QPet. Nothing has been written yet.|QPetで書き出した完全なJSONファイルを選んでください。まだ変更はありません。|QPet에서 내보낸 전체 JSON 파일을 선택하세요. 아직 변경된 내용이 없어요.|Elige el archivo JSON completo exportado por QPet. No se ha escrito nada.|Choisis le fichier JSON complet exporté par QPet. Aucune donnée n’a été écrite.
保存失败|Couldn’t save|保存できませんでした|저장 실패|No se pudo guardar|Échec de l’enregistrement
保存失败：{0}|Couldn’t save – {0}|保存できませんでした（{0}）|저장 실패 · {0}|No se pudo guardar – {0}|Échec de l’enregistrement – {0}
备份密码至少 8 位|Use at least 8 characters for the backup password.|バックアップのパスワードは8文字以上必要です。|백업 암호는 8자 이상이어야 해요.|La contraseña debe tener al menos 8 caracteres.|Le mot de passe doit contenir au moins 8 caractères.
两次密码不同|Passwords don’t match|パスワードが一致しません|암호가 일치하지 않아요|Las contraseñas no coinciden|Les mots de passe ne correspondent pas
已导出小窝备份|Home backup exported|おうちのバックアップを書き出しました|보금자리 백업을 내보냈어요|Copia de la casa exportada|Sauvegarde du foyer exportée
导出失败，请检查保存位置和文件大小|Export failed. Check the destination and file size.|書き出せませんでした。保存先と容量をご確認ください。|내보내지 못했어요. 저장 위치와 파일 크기를 확인하세요.|Error de exportación. Revisa la ubicación y el tamaño del archivo.|Échec de l’export. Vérifie la destination et la taille du fichier.
密码不正确，请重试。|Incorrect password. Try again.|パスワードが違います。もう一度お試しください。|암호가 틀렸어요. 다시 시도하세요.|Contraseña incorrecta. Inténtalo de nuevo.|Mot de passe incorrect. Réessaie.
请稍候再试。连续输错 5 次需等待 1 分钟。|Try again shortly. Five failed attempts require a one-minute wait.|5回間違えました。1分後にもう一度お試しください。|5회 연속 실패했어요. 1분 후 다시 시도하세요.|Espera un minuto tras cinco intentos fallidos.|Après cinq essais infructueux, attends une minute.
存档暂时无法读写，请检查存储空间。|Save unavailable. Check your free storage.|セーブにアクセスできません。空き容量を確認してください。|저장 파일에 접근할 수 없어요. 여유 공간을 확인하세요.|Partida no disponible. Comprueba el espacio libre.|Sauvegarde inaccessible. Vérifie l’espace disponible.
无法切换，请重新打开调试页面。|Couldn’t switch. Reopen the debug panel.|切り替えられません。デバッグ画面を開き直してください。|전환하지 못했어요. 디버그 화면을 다시 여세요.|No se pudo cambiar. Reabre el panel de depuración.|Changement impossible. Rouvre le panneau de débogage.
正在验证…|Checking…|確認中…|확인 중…|Comprobando…|Vérification…
已进入管理员测试档|Administrator test save active|管理者テストデータに切り替えました|관리자 테스트 저장으로 전환했어요|Partida de prueba activa|Partie de test activée
已回到普通档|Back to your regular save|通常のデータに戻りました|일반 저장으로 돌아왔어요|Partida normal activa|Retour à la partie normale
已开启调试，下次打开仍可使用|Debug tools unlocked for future sessions|次回からもデバッグを使えます|다음 실행에도 디버그를 사용할 수 있어요|Depuración desbloqueada para futuras sesiones|Le débogage restera disponible au prochain lancement
继续|Continue|続ける|계속|Continuar|Continuer
`);
// Breed cards used by both the first meeting and later adoptions.
QPetLocale.register(`
重点色|Colour points|ポイントカラー|포인트 무늬|Puntas oscuras|Extrémités foncées
蓝眼|Blue eyes|青い瞳|파란 눈|Ojos azules|Yeux bleus
圆脸厚毛|Round face and plush fur|丸顔でもこもこ|동그란 얼굴과 풍성한 털|Cara redonda y pelo denso|Joues rondes et fourrure dense
琥珀眼|Amber eyes|琥珀色の瞳|호박색 눈|Ojos ámbar|Yeux ambrés
虎斑|Tabby stripes|しま模様|줄무늬|Atigrado|Pelage tigré
胖乎乎|Chubby cheeks|ぷくぷく|통통한 볼|Mofletes redondos|Joues rebondies
银色经典虎斑|Silver classic tabby|シルバーの渦巻き模様|은빛 클래식 태비|Atigrado clásico plateado|Robe argentée marbrée
黄绿眼|Hazel-green eyes|黄緑色の瞳|연두색 눈|Ojos verde avellana|Yeux vert noisette
面罩|Dark mask|マスク模様|마스크 무늬|Antifaz|Masque foncé
立耳|Pricked ears|立ち耳|쫑긋한 귀|Orejas erguidas|Oreilles dressées
蓬尾|Fluffy tail|ふさふさの尻尾|복슬복슬한 꼬리|Cola esponjosa|Queue touffue
垂耳|Floppy ears|たれ耳|늘어진 귀|Orejas caídas|Oreilles tombantes
长毛|Long coat|長毛|긴 털|Pelo largo|Poil long
温柔|Gentle|やさしい|다정해요|Dulce|Tout doux
浅橄榄眼|Pale olive eyes|淡いオリーブ色の瞳|밝은 올리브색 눈|Ojos verde oliva claro|Yeux vert olive clair
会摆好角度等你夸|Finds the perfect pose for a compliment|褒められたくてポーズを決める|칭찬을 기다리며 포즈를 잡아요|Posa para que le digas lo guapa que es|Prend la pose et attend un compliment
白焰脸|White blaze|白いハチワレ|얼굴의 흰 불꽃 무늬|Franja blanca en la cara|Flamme blanche sur le museau
戏多，连自己的爪子都要查一查|Investigates everything, even those suspicious paws|自分の足まで気になるお調子者|자기 발도 수상하다며 살펴봐요|Investiga hasta sus propias patitas|Mène l’enquête jusque sur ses propres pattes
海豹双色|Seal bicolour|シールバイカラー|실 바이컬러|Bicolor foca|Bicolore seal
蓬松围脖|Fluffy ruff|ふんわりした胸毛|풍성한 목털|Cuello esponjoso|Collerette duveteuse
爱把下巴搁在身边|Rests a soft chin by your side|そばであごをのせるのが好き|곁에 턱을 괴는 걸 좋아해요|Le gusta apoyar la barbilla junto a ti|Aime poser son menton près de toi
大耳朵|Big ears|大きな耳|커다란 귀|Orejas grandes|Grandes oreilles
卷毛|Curly coat|巻き毛|곱슬털|Pelo rizado|Poil bouclé
听到动静就探头|Peeks out at every sound|物音がするとひょっこり顔を出す|작은 소리에도 고개를 내밀어요|Se asoma al menor ruido|Pointe le nez au moindre bruit
棉花糖卷毛|Cotton-candy curls|わたあめみたいな巻き毛|솜사탕 같은 곱슬털|Rizos de algodón de azúcar|Boucles de barbe à papa
开心就原地踏小碎步|Does a little happy shuffle|うれしいと足踏みする|신나면 총총 발을 굴러요|Da pasitos de alegría|Piétine de joie
半立耳|Half-pricked ears|半立ち耳|반쯤 선 귀|Orejas semierguidas|Oreilles à demi dressées
总会观察主人在看哪里|Follows your gaze|いつも視線の先を追う|늘 시선을 따라가요|Sigue tu mirada|Suit ton regard
雪色绒毛|Snowy fluff|雪のような毛並み|눈처럼 하얀 털|Pelaje de nieve|Fourrure neigeuse
喜欢歪头对你笑|Tilts that smile just for you|首をかしげてにっこり|고개를 갸웃하며 웃어 줘요|Te sonríe ladeando la cabeza|Penche la tête pour te sourire
奶白眉|Cream eyebrows|クリーム色の眉|크림색 눈썹|Cejas de color crema|Sourcils crème
背过身也在偷偷听你说话|Listens even with a turned back|そっぽを向いても聞き耳を立てる|뒤돌아서도 귀를 기울여요|Te escucha incluso de espaldas|T’écoute même de dos
奶白金长发|Long, creamy gold locks|クリームゴールドの長い毛|크림빛 금색 장모|Melena rubia y cremosa|Mèches longues blond crème
喜欢展示今天的发饰|Shows off today’s bow|今日の髪飾りを見せたがる|오늘 머리 장식을 자랑해요|Presume del lazo de hoy|Montre fièrement son nœud du jour
再看我一眼嘛，我把这边的毛也理好啦。|Look again! I’ve brushed this side too.|もう一度見て。こっちの毛も整えたよ。|한 번만 더 봐 줘요. 이쪽 털도 정리했어요.|¡Mírame otra vez! También me he peinado este lado.|Regarde encore ! J’ai aussi lissé ce côté.
嘘，我在等它露出破绽……哪只爪子？|Shh, I’m waiting for it to slip up… Which paw was it?|しーっ、隙を狙ってるの……どっちの足だっけ？|쉿, 빈틈을 노리는 중이에요… 어느 발이었지?|Chis, espero a que se despiste… ¿Qué pata era?|Chut, j’attends le bon moment… C’était quelle patte ?
慢一点也没关系。我在这儿呢。|Take your time. I’m right here.|ゆっくりでいいよ。ここにいるからね。|천천히 해도 돼요. 여기 있을게요.|Sin prisa. Estoy aquí.|Prends ton temps. Je suis là.
耳朵已经竖好啦！|I’m all ears!|お耳、ぴんと立てたよ！|귀를 쫑긋 세웠어요!|¡Te escucho con las orejas bien altas!|Je suis tout ouïe !
一听见你说话，我就忍不住摇尾巴。|My tail starts wagging the moment I hear you.|声を聞くとしっぽが勝手に動くんだ。|목소리만 들어도 꼬리가 흔들려요.|En cuanto te oigo, se me mueve la cola.|Dès que je t’entends, ma queue frétille.
你往哪边看？我跟着你。|Where are you looking? I’ll follow your lead.|どこ見てるの？ぼくも一緒に見るよ。|어디 봐요? 나도 볼래요.|¿Qué miras? Voy contigo.|Tu regardes où ? Je te suis.
来抱抱吧，今天也辛苦啦。|Come here for a hug. You’ve done a lot today.|今日もお疲れさま。ぎゅっとしよう。|오늘도 고생했어요. 꼭 안아 줄게요.|Ven a por un abrazo. Hoy has hecho mucho.|Viens faire un câlin. Tu as bien travaillé aujourd’hui.
我才没偷看。你继续说。|I wasn’t peeking. Go on.|こっそり見てなんかないよ。話を続けて。|몰래 본 거 아니에요. 계속 얘기해 줘요.|No estaba mirando. Sigue hablando.|Je n’ai pas regardé, promis. Continue.
你看，今天的蝴蝶结也很漂亮。|Look how pretty my bow is today!|見て、今日のリボンもかわいいでしょ。|오늘 리본도 예쁘죠?|¡Mira qué bonito es mi lazo de hoy!|Regarde mon joli nœud du jour !
`);
// Diary events and friendship milestones. The friend is a player-chosen name.
QPetLocale.register(`
第一次和你击掌|Our first high five|初めてのハイタッチ|첫 하이파이브|Nuestro primer choque de pata|Notre premier « tape là »
第一次和你扑着玩|Our first pouncing game|初めての飛びつき遊び|첫 사냥 놀이|Nuestro primer juego de caza|Notre premier jeu de chasse
第一次和你一起踩节拍|Our first dance in time|初めて一緒に刻んだリズム|처음으로 함께 박자 맞추기|Nuestro primer baile al compás|Nos premiers pas en rythme
第一次被你轻轻拍了拍|Your first gentle pat|初めての優しいぽんぽん|처음 토닥여 준 날|Tu primera palmadita|Ta première petite tape
第一次享受你的抚摸|Your first caress|初めてなでてもらった日|처음 쓰다듬어 준 날|Tu primera caricia|Ta première caresse
第一次被你照顾|The first time you helped me feel better|初めて看病してくれた日|처음 간호해 준 날|La primera vez que me cuidaste|La première fois que tu m’as soigné
第一次洗香香|My first bath|初めてのお風呂|첫 목욕|Mi primer baño|Mon premier bain
第一次睡着时被你盖上小毯子|The first time you tucked me in|初めて寝ている間に毛布をかけてくれた日|잠든 사이 처음 담요를 덮어 준 날|La primera vez que me arropaste|Ma première nuit sous ta couverture
第一次有你帮忙打扫|Our first cleanup|初めてお掃除してくれた日|처음 청소해 준 날|Nuestra primera limpieza|Notre premier ménage
第一次把脸贴到你手心|My first nuzzle in your palm|初めて手のひらにすり寄った日|처음 손바닥에 얼굴을 비빈 날|Mi primer mimo en tu mano|Mon premier câlin au creux de ta main
第一次追逐羽毛|My first feather chase|初めて羽を追いかけた日|처음 깃털을 쫓은 날|Mi primera persecución de una pluma|Ma première chasse à la plume
第一次伏低身子扑住小毛球|My first pounce on the pom-pom|初めて毛玉を捕まえた日|처음 털실 공을 덮친 날|Mi primer salto sobre el pompón|Mon premier bond sur le pompon
第一次跟你来回拨小毛球|Our first game of catch with the pom-pom|初めての毛玉パス|처음 털실 공을 주고받은 날|Nuestro primer pase con el pompón|Notre première passe avec le pompon
第一次和你轮流顶不倒鸭|We took turns nudging the wobbly duck|初めて交代でアヒルをつついた日|오뚝이 오리를 번갈아 밀어 본 첫날|Jugamos por turnos con el patito|On a poussé le canard à tour de rôle
第一次和你玩纸箱躲猫猫|Our first game of hide-and-seek in a box|初めての段ボールかくれんぼ|첫 상자 숨바꼭질|Nuestro primer escondite en la caja|Notre premier cache-cache dans le carton
第一次回应我的小邀请，我们越来愈有默契了|You answered my little invitation for the first time.|初めてお誘いに応えてくれた日。通じ合ってきたね。|처음으로 내 초대에 응해 줬어요. 우리 제법 잘 맞죠?|Aceptaste mi primera invitación. Cada vez nos entendemos mejor.|Tu as répondu à ma première invitation. On se comprend de mieux en mieux.
认识你已经有 {0} 天啦|We met {0} days ago!|出会ってもう{0}日だね！|만난 지 벌써 {0}일이에요!|¡Nos conocemos desde hace {0} días!|On se connaît depuis {0} jours !
又一起过了一个春夏秋冬|Another year through all four seasons|また一緒に四季を過ごしたね|또 한 번 사계절을 함께했어요|Otro año juntos, estación tras estación|Une nouvelle année à travers les quatre saisons
我们更亲近了 · {0}|Growing closer · {0}|もっと仲良くなったね · {0}|더 가까워졌어요 · {0}|Cada vez más cerca · {0}|Toujours plus proches · {0}
和{0}一起推了小球|Played ball with {0}|{0}とボール遊び|{0} 친구와 공놀이|Jugué a la pelota con {0}|Jeu de balle avec {0}
和{0}挨在一起打盹|Napped next to {0}|{0}と寄り添ってお昼寝|{0} 친구 옆에서 낮잠|Dormí la siesta junto a {0}|Sieste près de {0}
和{0}互相学着做动作|Copied each other’s moves with {0}|{0}とまねっこ遊び|{0} 친구와 서로 따라 하기|Imité los gestos de {0}|Jeu d’imitation avec {0}
和{0}鼻尖碰了鼻尖|Touched noses with {0}|{0}と鼻先でごあいさつ|{0} 친구와 코 인사|Choqué la nariz con {0}|Museau contre museau avec {0}
`);
// Celebrations. The calendar picks the local date and this layer only selects the printed words.
QPetLocale.register(`
一起过生日|Our shared birthday|ふたりの誕生日|함께 맞는 생일|Nuestro cumpleaños|Notre anniversaire commun
生日快乐|Happy birthday|お誕生日おめでとう|생일 축하해요|Feliz cumpleaños|Joyeux anniversaire
{0}的生日|{0}’s birthday|{0}の誕生日|{0}의 생일|Cumpleaños de {0}|Anniversaire de {0}
今天我们一起过生日！|We share a birthday today!|今日はふたりの誕生日だね！|오늘은 우리 둘 다 생일이에요!|¡Hoy cumplimos años los dos!|C’est notre anniversaire à tous les deux !
生日快乐！今年也陪你一起许愿。|Happy birthday! Let’s make a wish together.|おめでとう！今年も一緒にお願いごとをしよう。|생일 축하해요! 올해도 함께 소원을 빌어요.|¡Feliz cumpleaños! Pidamos un deseo juntos.|Joyeux anniversaire ! Faisons un vœu ensemble.
今天我过生日，抱抱我吧！|It’s my birthday! Can I have a cuddle?|今日はぼくの誕生日。ぎゅっとして！|오늘은 내 생일이에요. 안아 줘요!|¡Hoy es mi cumpleaños! ¿Me das un abrazo?|C’est mon anniversaire ! Tu me fais un câlin ?
元旦|New Year’s Day|元日|새해 첫날|Año Nuevo|Jour de l’an
新年的第一颗星星，送给你！|The first star of the year is yours!|新年の一番星をあげるね！|새해 첫 별을 선물할게요!|¡La primera estrella del año es para ti!|La première étoile de l’année est pour toi !
除夕|Lunar New Year’s Eve|春節の大みそか|설 전날|Víspera del Año Nuevo lunar|Réveillon du Nouvel An lunaire
今晚守岁，给你留了最暖的位置。|Staying up for the new year? I saved you the warmest spot.|今夜は年越し。いちばん暖かい場所を空けておいたよ。|오늘 밤 새해를 기다리며 가장 따뜻한 자리를 비워 뒀어요.|Te he guardado el rincón más cálido para recibir el año.|Je t’ai gardé la place la plus chaude pour attendre la nouvelle année.
春节|Lunar New Year|春節|설날|Año Nuevo lunar|Nouvel An lunaire
小爪作揖，祝你新春旺旺！|Paws together to wish you a happy new year!|両手をそろえて春節のごあいさつ。いい年になりますように！|두 발을 모아 세배할게요. 새해 복 많이 받으세요!|¡Junto mis patitas para desearte un feliz año!|Pattes jointes, je te souhaite une belle année !
元宵节|Lantern Festival|元宵節|정월 대보름|Fiesta de los Faroles|Fête des lanternes
今晚的月亮，像一颗圆圆的汤圆。|Tonight’s moon looks like a sweet round rice dumpling.|今夜の月、まん丸の湯円みたい。|오늘 달이 동글동글한 찹쌀 경단 같아요.|La luna parece una bolita dulce de arroz.|La lune ressemble à une petite boule de riz sucrée.
清明|Qingming Festival|清明節|청명절|Festival de Qingming|Fête de Qingming
春风吹来啦，我陪你坐一会儿。|A spring breeze. I’ll sit with you for a while.|春風だね。少し一緒に座ろう。|봄바람이 불어요. 곁에 잠시 앉아 있을게요.|Ya sopla la brisa de primavera. Me siento un rato contigo.|Un petit vent de printemps. Je reste un peu avec toi.
端午节|Dragon Boat Festival|端午節|단오절|Fiesta del Barco Dragón|Fête des Bateaux-Dragons
闻到粽叶香了，愿你端午安康。|I smell zongzi leaves. Wishing you a healthy Dragon Boat Festival.|ちまきの葉のいい香り。健やかな端午節を過ごしてね。|쭝쯔 잎 향이 나요. 건강한 단오 보내세요.|Huele a hojas de zongzi. ¡Que disfrutes de la fiesta con salud!|Je sens les feuilles de zongzi. Bonne fête et bonne santé !
七夕|Qixi Festival|七夕|칠석|Fiesta de Qixi|Fête de Qixi
你在这头，我就从星星那头跑来。|I’d run across the stars to reach you.|星の向こうからでも会いに走ってくるよ。|별 너머에서도 달려올게요.|Cruzaría las estrellas corriendo para llegar a ti.|Je traverserais les étoiles en courant pour te rejoindre.
中秋节|Mid-Autumn Festival|中秋節|중추절|Fiesta del Medio Otoño|Fête de la Lune
月亮圆了，我们也团圆啦。|The moon is full, and we’re together again.|まんまるお月さま。ふたりもまた一緒だね。|보름달이 떴어요. 우리도 다시 만났네요.|La luna está llena y volvemos a estar juntos.|La lune est pleine et nous voilà réunis.
国庆节|China’s National Day|中国の国慶節|중국 국경절|Día Nacional de China|Fête nationale chinoise
国庆快乐，一起去看烟花吧！|Happy National Day! Let’s watch the fireworks.|国慶節だね。一緒に花火を見よう！|국경절이에요. 불꽃놀이 보러 가요!|¡Feliz Día Nacional! Veamos los fuegos artificiales.|Bonne fête nationale ! Allons voir le feu d’artifice.
劳动节|Labour Day|メーデー|노동절|Día del Trabajo|Fête du Travail
今天辛苦的小手，借我枕一下好不好？|Your hands worked hard today. Can I rest my chin on one?|今日も頑張ったその手、ちょっと枕にしてもいい？|오늘도 수고한 손에 턱을 살짝 올려도 될까요?|Tus manos han trabajado mucho. ¿Puedo usarlas de almohada?|Tes mains ont bien travaillé. Je peux y poser mon menton ?
儿童节|Children’s Day|子どもの日|어린이날|Día de la Infancia|Journée des enfants
今天你也当小朋友，我陪你玩！|Let’s be kids together today and play!|今日は一緒に子どもに戻って遊ぼう！|오늘은 우리도 어린이처럼 놀아요!|¡Hoy volvemos a ser niños! ¿Jugamos?|Aujourd’hui, on redevient des enfants. Viens jouer !
重阳节|Double Ninth Festival|重陽節|중양절|Fiesta del Doble Nueve|Fête du Double Neuf
菊花开啦，要不要一起登高看秋天？|The chrysanthemums are out. Shall we climb a hill to see autumn?|菊が咲いたよ。高いところから秋を眺めようか。|국화가 피었어요. 함께 올라가서 가을을 볼까요?|Ya florecen los crisantemos. ¿Subimos a ver el otoño?|Les chrysanthèmes sont en fleurs. On monte admirer l’automne ?
情人节|Valentine’s Day|バレンタインデー|밸런타인데이|San Valentín|Saint-Valentin
这一颗小小的心，收好啦。|A tiny heart for you. Keep it safe.|小さなハート、大事にしてね。|작은 하트를 소중히 간직해 줘요.|Este corazoncito es para ti. Guárdalo bien.|Voici un petit cœur pour toi. Garde-le bien.
复活节|Easter|イースター|부활절|Pascua|Pâques
我找到一颗小彩蛋，快看！|Look! I found an Easter egg.|見て、イースターエッグを見つけたよ！|부활절 달걀을 찾았어요. 봐요!|¡Mira! Encontré un huevo de Pascua.|Regarde, j’ai trouvé un œuf de Pâques !
万圣节|Halloween|ハロウィン|핼러윈|Halloween|Halloween
不给摸摸就捣蛋！|Trick or pets!|なでてくれなきゃいたずらするぞ！|쓰다듬어 주지 않으면 장난칠 거예요!|¡Truco o caricia!|Une caresse ou un sort !
感恩节|Thanksgiving|感謝祭|추수감사절|Acción de Gracias|Thanksgiving
谢谢你把我接回家。|Thank you for bringing me home.|お迎えしてくれてありがとう。|나를 집에 데려와 줘서 고마워요.|Gracias por traerme a casa.|Merci de m’avoir accueilli chez toi.
圣诞节|Christmas|クリスマス|크리스마스|Navidad|Noël
圣诞快乐！我把小星星挂在树尖啦。|Merry Christmas! I put the little star on top.|メリークリスマス！てっぺんに星を飾ったよ。|메리 크리스마스! 나무 꼭대기에 별을 달았어요.|¡Feliz Navidad! Puse la estrella en la punta del árbol.|Joyeux Noël ! J’ai accroché l’étoile en haut du sapin.
平安夜|Christmas Eve|クリスマスイブ|크리스마스이브|Nochebuena|Réveillon de Noël
平安夜，愿你的每个梦都暖暖的。|Sweet, cosy dreams this Christmas Eve.|今夜はあたたかな夢を見てね。|크리스마스이브에 포근한 꿈을 꿔요.|Que tengas sueños cálidos esta Nochebuena.|Que tes rêves soient doux en cette veille de Noël.
`);
// Appointments, owner preferences and remembered cues
QPetLocale.register(`
面试|interview|面接|면접|entrevista|entretien
考试|exam|試験|시험|examen|examen
答辩|defense|口頭試問|논문 심사|defensa|soutenance
比赛|competition|試合|시합|competición|compétition
汇报|presentation|発表|발표|presentación|présentation
会议|meeting|会議|회의|reunión|réunion
记下这一天啦，到时候给你加油！|I’ve marked the day. I’ll be cheering for you!|その日、覚えたよ。応援するね！|그날 기억해 둘게. 내가 응원할게!|¡Ya apunté el día! Te estaré animando.|J’ai noté le jour. Je serai là pour t’encourager !
你说的是哪一天的哪件事呀？|Which event and which day did you mean?|いつの、どの予定かな？|어느 날, 어떤 일정 말이야?|¿De qué día y de qué evento hablas?|Tu parles de quel événement, et de quel jour ?
日程记满啦，先帮我整理一下好吗？|My calendar is full. Can we make some room?|予定がいっぱいだよ。少し整理してくれる？|일정이 꽉 찼어. 조금 정리해 줄래?|Mi agenda está llena. ¿Hacemos sitio?|Mon agenda est plein. On fait un peu de place ?
我的日记|My diary|ぼくの日記|내 일기|Mi diario|Mon journal
这个时段少打扰|Fewer interruptions at this time|この時間帯はそっと見守る|이 시간에는 조용히 지내기|Menos interrupciones a esta hora|Moins de sollicitations à cette heure
前一篇|Previous entry|前の日記|이전 일기|Entrada anterior|Entrée précédente
后一篇|Next entry|次の日記|다음 일기|Entrada siguiente|Entrée suivante
今天这一页还是空的。|My page for today is still blank.|今日のページはまだ真っ白。|오늘은 아직 빈 페이지야.|Mi página de hoy sigue en blanco.|Ma page du jour est encore blanche.
我吃了顿饭。|I had a meal.|ごはんを食べたよ。|밥을 먹었어.|Comí un poco.|J’ai pris mon repas.
我喝了水。|I had a drink of water.|お水を飲んだよ。|물을 마셨어.|Bebí agua.|J’ai bu de l’eau.
我和你玩了一会儿。|I played with you for a while.|一緒にちょっと遊んだよ。|너랑 잠깐 놀았어.|Jugué contigo un rato.|J’ai joué un peu avec toi.
你挠了挠我的下巴。|You scratched me under the chin.|あごの下をかいてくれたよ。|네가 내 턱 밑을 긁어 줬어.|Me rascaste bajo la barbilla.|Tu m’as gratté sous le menton.
你轻轻摸了我。|You gave me a gentle stroke.|やさしくなでてくれたよ。|날 살살 쓰다듬어 줬어.|Me acariciaste con cuidado.|Tu m’as fait une douce caresse.
我和你碰了碰掌。|I gave you a high five.|一緒にハイタッチしたよ。|너랑 하이파이브했어.|Chocamos los cinco.|J’ai tapé dans ta main.
我睡着时，你给我盖了小毯子。|You tucked a blanket around me as I slept.|眠っていたら毛布をかけてくれたよ。|내가 잠들었을 때 담요를 덮어 줬어.|Me tapaste con una manta mientras dormía.|Tu m’as mis une couverture pendant mon sommeil.
我把脸贴到了你手心。|I nestled my face in your palm.|手のひらに顔をすり寄せたよ。|네 손바닥에 얼굴을 기댔어.|Acurruqué la cara en tu mano.|J’ai blotti ma tête dans ta main.
我洗了个澡。|I had a bath.|お風呂に入ったよ。|목욕했어.|Me di un baño.|J’ai pris un bain.
我和你碰了碰鼻尖。|I touched noses with you.|鼻と鼻でごあいさつしたよ。|너랑 코끝을 맞댔어.|Juntamos las narices.|J’ai touché ton nez du bout du mien.
我看着斑鸠吃完玉米飞走了。|I watched the dove finish the corn and fly away.|ハトがトウモロコシを食べ終えて飛び立つのを見送ったよ。|멧비둘기가 옥수수를 다 먹고 날아가는 걸 봤어.|Vi cómo la tórtola terminó el maíz y se fue volando.|J’ai regardé la tourterelle finir le maïs et s’envoler.
我往前一扑，斑鸠飞走了。|I pounced and the dove flew off.|飛びついたらハトが飛んでいったよ。|내가 달려드니 멧비둘기가 날아갔어.|Salté hacia la tórtola y se fue volando.|J’ai bondi et la tourterelle s’est envolée.
斑鸠飞走时，我回头看了你一眼。|I looked back at you as the dove flew away.|ハトが飛び立ったとき、振り返って君を見たよ。|멧비둘기가 날아가자 뒤돌아 널 봤어.|Cuando la tórtola se fue volando, me volví para mirarte.|Quand la tourterelle s’est envolée, je me suis tourné vers toi.
盒盖突然弹开，吓了我一跳。|The lid popped open and gave me a fright.|ふたが急に開いてびっくりしたよ。|뚜껑이 갑자기 열려서 깜짝 놀랐어.|La tapa se abrió de golpe y me asusté.|Le couvercle a sauté et j’ai sursauté.
盒盖弹开吓了我一跳，你陪我缓了过来。|The lid startled me. You helped me calm down.|ふたが開いてびっくりしたけど、そばにいてくれて落ち着いたよ。|뚜껑이 열려서 놀랐는데 네 덕분에 진정됐어.|La tapa me asustó. Me ayudaste a calmarme.|Le couvercle m’a fait peur. Tu m’as aidé à retrouver mon calme.
你叫我，我就来到了你身边。|You called and I came over to you.|呼んでくれたから、そばまで行ったよ。|네가 불러서 곁으로 갔어.|Me llamaste y fui a tu lado.|Tu m’as appelé et je suis venu près de toi.
你叫我时，我停下了追逐。|I stopped chasing when you called me.|呼ばれて追いかけるのをやめたよ。|네가 부르자 쫓아가던 걸 멈췄어.|Dejé de correr detrás cuando me llamaste.|J’ai arrêté ma course quand tu m’as appelé.
今天，纸飞机上多了一枚小爪印。|A tiny paw print landed on the paper plane today.|今日、紙飛行機に小さな肉球の跡がついたよ。|오늘 종이비행기에 작은 발자국을 남겼어.|Hoy apareció una huellita en el avión de papel.|Une petite empreinte de patte sur notre avion en papier, aujourd’hui.
今天，我们有了自己的小屋。|Today we got a little home of our own.|今日、ふたりのおうちができたよ。|오늘 우리만의 작은 집이 생겼어.|Hoy estrenamos nuestra casita.|Aujourd’hui, on a emménagé chez nous.
你钓到了第一条鱼，我在岸边陪着你。|I was on the bank with you when you caught your first fish.|初めての魚が釣れたね。岸辺で一緒に見てたよ。|네가 첫 물고기를 잡을 때 강가에서 함께 있었어.|Te acompañé en la orilla cuando pescaste tu primer pez.|J’étais sur la berge avec toi pour ta première prise.
我在窗边看见了斑鸠。|I saw a dove at the window.|窓辺でハトを見たよ。|창가에서 멧비둘기를 봤어.|Vi una tórtola en la ventana.|J’ai vu une tourterelle à la fenêtre.
你告诉我，{0}很顺利！|You told me your {0} went well!|{0}がうまくいったって教えてくれたよ！|{0} 잘됐다고 알려 줬어!|¡Me contaste que te fue bien en tu {0}!|Tu m’as dit que tout s’était bien passé ({0}) !
你告诉我，{0}没能如愿。|You told me your {0} didn’t go as you hoped.|{0}が思うようにいかなかったって話してくれたよ。|{0} 결과가 아쉬웠다고 얘기해 줬어.|Me contaste que tu {0} no salió como esperabas.|Tu m’as dit que ça ne s’était pas passé comme prévu ({0}).
你告诉我，{0}已经结束了。|You told me your {0} was over.|{0}が終わったって教えてくれたよ。|{0} 끝났다고 알려 줬어.|Me contaste que terminó tu {0}.|Tu m’as dit que c’était terminé ({0}).
今天要{0}啦，我给你加油！|Your {0} is today. I’m rooting for you!|今日は{0}だね。応援してるよ！|오늘 {0} 있는 날이지? 내가 응원할게!|¡Hoy tienes {0}! ¡Estoy contigo!|Au programme aujourd’hui, {0} ! Je suis de tout cœur avec toi.
今天的{0}还顺利吗？|How did your {0} go today?|今日の{0}、うまくいった？|오늘 {0} 어땠어?|¿Qué tal te fue hoy en tu {0}?|Alors, {0} aujourd’hui… ça s’est bien passé ?
明天{0}呀。今晚陪你早点休息。|Your {0} is tomorrow. Let’s get an early night.|明日は{0}だね。今夜は一緒に早く寝よう。|내일 {0} 있구나. 오늘은 같이 일찍 자자.|Mañana tienes {0}. Hoy nos acostamos temprano.|Demain, {0} au programme. Ce soir, on se couche tôt.
好，开会时的约定已经取消了。|Okay, I’ve dropped our meeting routine.|うん、会議中の約束は取り消したよ。|응, 회의 때 지키기로 한 약속은 취소했어.|Vale, olvido nuestro acuerdo para las reuniones.|D’accord, j’oublie notre petit rituel des réunions.
嗯，我会少主动邀请你做这件事。|Okay, I’ll ask less often.|うん、これからはあまり誘わないね。|응, 다음부터는 좀 덜 조를게.|Vale, te lo pediré menos.|D’accord, je te le demanderai moins souvent.
好，像以前一样。|Okay, back to our old routine.|うん、前と同じに戻すね。|응, 전처럼 할게.|Vale, como antes.|D’accord, comme avant.
好，这件事以后不提啦。|Okay, I won’t bring it up again.|うん、もうその話はしないよ。|그래, 다시 꺼내지 않을게.|Vale, no volveré a mencionarlo.|D’accord, je n’en parlerai plus.
你想取消哪件约定呀？|Which promise should I forget?|どの約束を取り消すの？|어떤 약속을 취소할까?|¿Qué promesa quieres cancelar?|Quelle promesse veux-tu annuler ?
嗯，我不会再提醒啦。|Okay, I won’t remind you again.|うん、もうお知らせしないね。|응, 이제 알려 주지 않을게.|Vale, no te lo recordaré más.|D’accord, je ne te le rappellerai plus.
好呀，{0}！|Okay, {0}!|わかった、{0}！|응, {0}!|¡Vale, {0}!|D’accord, {0} !
记住啦，听到「{0}」我就{1}！|Got it! When I hear “{0}”, I’ll do “{1}”.|覚えたよ！「{0}」って聞いたら「{1}」だね！|기억했어! ‘{0}’ 소리가 들리면 ‘{1}’ 할게!|¡Lo tengo! Si oigo «{0}», haré «{1}».|C’est noté ! Quand j’entendrai « {0} », je ferai « {1} ».
好，我会少打扰你。|Okay, I’ll give you some space.|うん、静かにしてるね。|응, 조용히 있을게.|Vale, te dejaré un poco de espacio.|D’accord, je te laisserai plus de tranquillité.
好，又能提醒你啦。|I can remind you again!|またお知らせできるね！|다시 알려 줄 수 있겠다!|¡Ya puedo volver a avisarte!|Je peux de nouveau te faire signe !
给你拜年啦，好运喵喵来！|Happy New Year! May good luck come purring your way!|あけましておめでとう！福を招くにゃ！|새해 복 많이 받아! 행운을 불러 줄게, 야옹!|¡Feliz Año Nuevo! ¡Que te llueva suerte, miau!|Bonne année ! Je t’apporte plein de chance, miaou !
我满1岁啦！陪我一起吹蜡烛吧。|I’m one today! Blow out my candle with me.|今日で1歳！一緒にろうそくを吹き消そう。|오늘 한 살이야! 나랑 촛불 끄자.|¡Cumplo un año! Soplemos mi velita.|J’ai un an ! On souffle ma première bougie ?
我满{0}岁啦！陪我一起吹蜡烛吧。|I’m {0} today! Let’s blow out the candles.|今日で{0}歳！一緒にろうそくを吹き消そう。|오늘 {0}살이야! 나랑 촛불 끄자.|¡Cumplo {0} años! Soplemos las velitas.|J’ai {0} ans ! On souffle les bougies ensemble ?
今天是认识你的第 {0} 天，和我击个掌，留个纪念吧！|Day {0} together! High five to remember it by?|出会って{0}日目。記念にハイタッチしよう！|만난 지 {0}일째야! 기념으로 하이파이브 할까?|¡Día {0} juntos! ¿Chocamos la pata para celebrarlo?|Jour {0} ensemble ! On se tape dans la patte pour fêter ça ?
我记得 {0} 月 {1} 日。{2}，我记在日记里了。|I remember {0}/{1}. “{2}” is in my diary.|{0}月{1}日、覚えてるよ。「{2}」って日記に書いたの。|{0}월 {1}일 기억나. ‘{2}’라고 일기에 적어 뒀어.|Recuerdo el {1}/{0}. Escribí «{2}» en mi diario.|Je me rappelle le {1}/{0}. J’ai écrit « {2} » dans mon journal.
今天是认识你的第 {0} 天，我们见过 {1} 天啦！|Day {0} since we met! Days spent together so far — {1}.|出会って{0}日目。会えたのは{1}日だよ！|만난 지 {0}일째야. 함께한 날은 {1}일이야!|¡Nos conocimos hace {0} días! Días juntos hasta hoy, {1}.|On se connaît depuis {0} jours ! J’ai compté {1} jours ensemble.
`);
// Companion prompts, invitations and quick care
QPetLocale.register(`
朋友这会儿想歇歇，稍后再试吧|Your friend is resting. Try again later.|お友だちは休憩中。またあとでね。|친구가 쉬고 있어요. 조금 있다가 다시 불러요.|Tu amigo está descansando. Vuelve a intentarlo más tarde.|Ton ami se repose. Réessaie un peu plus tard.
没邀请成功，等一会儿再试吧|The invitation didn’t go through. Try again soon.|お誘いが届かなかったみたい。あとでもう一度ね。|초대가 전달되지 않았어요. 잠시 후 다시 시도해요.|No llegó la invitación. Inténtalo de nuevo en un rato.|L’invitation n’a pas abouti. Réessaie dans un instant.
咚、咚……是{0}传来的心跳吗？|Thump, thump… a heartbeat from {0}?|どくん、どくん…{0}からの鼓動かな？|두근두근… {0}에서 오는 심장 소리일까?|Toc, toc… ¿un latido de {0}?|Boum, boum… Un cœur qui bat sur {0} ?
听，{0}的智慧在敲门。|Listen! A little wisdom from {0} is knocking.|聞いて。{0}の知恵がノックしてる。|들어 봐. {0}의 지혜가 문을 두드려.|Escucha, la sabiduría de {0} llama a la puerta.|Écoute, la sagesse de {0} frappe à la porte.
便便还没铲（已 {0} 小时），点击铲屎|Time to scoop ({0} h). Tap to clean up.|お掃除待ち（{0}時間）。タップで片付け。|청소를 기다린 지 {0}시간. 눌러서 치워 주세요.|Lleva {0} h sin recoger. Toca para limpiar.|À ramasser depuis {0} h. Touche pour nettoyer.
左键拍拍 · 右键摸摸|Left click to pat · Right click to stroke|左クリックでぽんぽん · 右クリックでなでる|왼쪽 클릭은 토닥이기 · 오른쪽 클릭은 쓰다듬기|Clic izquierdo para dar palmaditas · Derecho para acariciar|Clic gauche pour tapoter · Clic droit pour caresser
道具：{0}|Tool — {0}|道具「{0}」|도구 · {0}|Objeto · {0}|Accessoire · {0}
哄睡|Tuck in|寝かしつけ|재우기|Dormir|Coucher
打扫|Clean up|お掃除|청소|Limpiar|Nettoyer
状态|Status|様子|상태|Estado|État
等伙伴醒来再照顾它吧|Wait until your pet wakes up.|目が覚めたらお世話しよう。|잠에서 깨면 돌봐 주세요.|Espera a que despierte.|Attends son réveil.
让它先睡一会儿，醒了再一起看吧|Let your pet sleep. You can watch together later.|今は寝かせてあげて。起きたら一緒に見よう。|조금 더 자게 두고, 일어나면 함께 봐요.|Deja que duerma un poco. Luego podéis mirar juntos.|Laisse ton compagnon dormir. Vous regarderez ensemble au réveil.
等它歇下来，再叫小伙伴来玩吧|Try inviting a friend once your pet settles down.|ひと休みしたら、お友だちを誘おう。|조금 쉬면 친구를 초대해 봐요.|Invita a un amigo cuando tu mascota se calme.|Invite un ami quand ton compagnon sera au calme.
等它歇下来再叫飞碟吧|Call the UFO once your pet settles down.|落ち着いたらUFOを呼ぼう。|조금 쉬면 UFO를 불러 봐요.|Llama al ovni cuando tu mascota se calme.|Appelle l’ovni quand ton compagnon sera au calme.
等它忙完，再一起看窗外吧|You can watch the window together in a moment.|手が空いたら一緒に窓の外を見よう。|하던 일을 마치면 함께 창밖을 봐요.|En un momento podréis mirar juntos por la ventana.|Vous pourrez bientôt regarder ensemble par la fenêtre.
可以在「陪伴偏好」中打开声音和呼噜声|Enable sound and purring in Preferences.|「好み」で音とゴロゴロをオンにしてね。|환경설정에서 소리와 골골송을 켜 주세요.|Activa el sonido y el ronroneo en Preferencias.|Active le son et les ronronnements dans les préférences.
现在正安静地陪着你|Keeping you quiet company.|静かにそばにいるよ。|지금은 조용히 곁에 있을게.|Te hago compañía en silencio.|Je reste là, tout doucement.
暂时无法播放呼噜声，请检查声音输出|I can’t purr right now. Check your audio output.|ゴロゴロが再生できないよ。音声出力を確認してね。|골골송을 재생할 수 없어요. 소리 출력을 확인해 주세요.|No se oye el ronroneo. Comprueba la salida de audio.|Ronronnement indisponible. Vérifie la sortie audio.
消息发送失败：{0}|Message failed — {0}|送信できませんでした（{0}）|전송하지 못했어요 · {0}|No se envió el mensaje. {0}|Échec de l’envoi. {0}
喝口水吧|Have a sip of water.|お水をひと口どうぞ。|물 한 모금 마셔요.|Bebe un poco de agua.|Bois un peu d’eau.
起来走走吧|Time for a little walk.|立って少し歩こう。|일어나서 조금 걸어요.|Levántate y pasea un poco.|Fais quelques pas.
托盘调试菜单已开启|Tray debug menu enabled.|トレイのデバッグメニューを有効にしました。|트레이 디버그 메뉴를 켰어요.|Menú de depuración de la bandeja activado.|Menu de débogage activé dans la barre d’état.
托盘调试菜单已隐藏|Tray debug menu hidden.|トレイのデバッグメニューを隠しました。|트레이 디버그 메뉴를 숨겼어요.|Menú de depuración de la bandeja oculto.|Menu de débogage masqué dans la barre d’état.
回小屋里再邀请朋友吧|Invite friends from your home.|おうちに戻ってお友だちを誘おう。|집으로 돌아가 친구를 초대해요.|Vuelve a casa para invitar a tus amigos.|Rentre à la maison pour inviter tes amis.
等它休息好了，再请朋友来吧|Let your pet rest before inviting friends.|ゆっくり休んでからお友だちを呼ぼう。|푹 쉬고 나서 친구를 불러요.|Deja que descanse antes de invitar a nadie.|Laisse ton compagnon se reposer avant d’inviter un ami.
家人|Family|家族|가족|Familia|Famille
狗狗可以陪你一起听雨|Dogs can listen to the rain with you.|わんこと一緒に雨音を聞こう。|강아지와 함께 빗소리를 들어요.|Tu perrito puede escuchar la lluvia contigo.|Ton chiot peut écouter la pluie avec toi.
先在陪伴偏好里打开呼噜声和音量吧|Enable purring and turn up the volume in Preferences.|「好み」でゴロゴロをオンにして音量を上げてね。|환경설정에서 골골송을 켜고 볼륨을 높여 주세요.|Activa el ronroneo y sube el volumen en Preferencias.|Active les ronronnements et monte le volume dans les préférences.
现在不方便，等会儿再一起休息吧|Let’s rest together in a moment.|あとで一緒にひと休みしよう。|조금 있다가 같이 쉬어요.|Descansemos juntos en un rato.|On fera une pause ensemble tout à l’heure.
暂时没有声音输出|No audio output available.|音声出力がありません。|소리를 출력할 수 없어요.|Sin salida de audio.|Aucune sortie audio.
陪我呼噜|Purr with me|一緒にゴロゴロ|같이 골골송|Ronronear|Ronronner
陪你呼噜 {0} 分钟|Purring for {0} min|{0}分間ゴロゴロするね|{0}분 동안 골골송을 들려줄게|Ronroneo durante {0} min|Ronrons pendant {0} min
一直陪你呼噜 · 在小窝里可以停下|Continuous purring · Stop in Nest|ずっとゴロゴロ · おうちで止められます|계속 골골송 · 보금자리에서 멈춰요|Ronroneo continuo · Páralo en el nido|Ronrons en continu · Arrêt dans le nid
收起窗景|Hide window|窓辺を閉じる|창가 닫기|Ocultar ventana|Masquer la fenêtre
小窝备份格式不正确|Invalid home backup format.|バックアップの形式が正しくありません。|보금자리 백업 형식이 잘못됐어요.|Formato de copia no válido.|Format de sauvegarde incorrect.
`);
// Spoken play, cooldown and care responses
QPetLocale.register(`
下巴在这儿歇一会儿。|I’ll rest my chin right here.|ここにあごを乗せて、ちょっとひと休み。|여기에 턱을 괴고 잠깐 쉴게.|Voy a apoyar la barbilla aquí un ratito.|Je pose mon menton ici un instant.
你来啦！|You’re here!|来てくれた！|왔구나!|¡Ya estás aquí!|Te voilà !
跟我一起，一二、一二～|Come on, one, two, one, two!|一緒に、いちに、いちに！|나랑 같이 하나 둘, 하나 둘!|¡Conmigo, un, dos, un, dos!|Avec moi, un, deux, un, deux !
刚刚跑到哪儿去了？|Where did you go just now?|さっきどこに行ってたの？|방금 어디 갔었어?|¿Adónde habías ido?|Tu étais où, à l’instant ?
……（发呆中）|… Just daydreaming.|……ぼんやり。|… 멍하니 있는 중.|… Soñando despierto.|… Dans la lune.
正搂着阿贝贝睡得香呢。|Fast asleep, cuddling a favorite toy.|お気に入りを抱いて、ぐっすり。|애착 인형을 꼭 안고 푹 자고 있어요.|Duerme abrazando su juguete favorito.|Gros dodo, le doudou entre les pattes.
阿贝贝就在旁边，轻一点哦。|My favorite toy’s right here. Gently, please.|お気に入りが隣にいるよ。そっとね。|애착 인형이 옆에 있어. 살살 부탁해.|Mi juguete está aquí al lado. Con cuidado.|Mon doudou est juste là. Tout doux.
已经睡着啦，让它好好休息吧。|Already asleep. Let your pet rest.|もう眠ってるよ。ゆっくり寝かせてね。|벌써 잠들었어요. 푹 쉬게 해 주세요.|Ya se durmió. Deja que descanse.|Ton compagnon dort déjà. Laisse-le se reposer.
这会儿想歇一歇。|I need a little rest.|今はちょっと休みたいな。|지금은 조금 쉬고 싶어.|Quiero descansar un poquito.|Je veux faire une petite pause.
等我想玩了，自己去拿呀。|I’ll get it myself when I’m ready to play.|遊びたくなったら自分で取りに行くね。|놀고 싶어지면 내가 가져올게.|Cuando tenga ganas de jugar iré a buscarlo.|J’irai le chercher quand j’aurai envie de jouer.
躲在纸箱后，只露出一点耳朵也被你找到啦。|Only my ears peeked out of the box and you still found me!|箱から耳がちょっと見えただけなのに、見つかっちゃった！|상자 뒤로 귀만 살짝 보였는데 어떻게 찾았어?|¡Solo asomaban mis orejas y me encontraste detrás de la caja!|Le bout des oreilles dépassait du carton et tu m’as trouvé !
唔……你回来啦。|Mmm… you’re back.|ん…おかえり。|으음… 돌아왔구나.|Mmm… ya has vuelto.|Mmm… te revoilà.
唔……先玩一下下。|Mmm… just a little game, then.|ん…ちょっとだけ遊ぼう。|으음… 잠깐만 놀자.|Mmm… juguemos un poquito.|Mmm… on joue juste un petit peu.
想听呼噜声，可以在陪伴偏好里试听小猫的声音。|You can listen to a kitten’s purr in Preferences.|「好み」で子猫のゴロゴロを聴けるよ。|환경설정에서 아기 고양이의 골골송을 들어 봐.|Puedes escuchar el ronroneo de un gatito en Preferencias.|Dans Préférences, tu peux écouter le ronronnement d’un chaton.
有点不舒服，先让我歇一会儿吧。|I don’t feel so good. Let me rest a bit.|ちょっと具合が悪いんだ。少し休ませてね。|몸이 좀 안 좋아. 잠깐 쉬게 해 줘.|No me encuentro muy bien. Déjame descansar un poquito.|Je ne me sens pas très bien. Laisse-moi me reposer un peu.
先让我趴一小会儿吧。|Let me lie here a little longer.|もう少しここで寝そべっていたいな。|조금만 더 엎드려 있을게.|Déjame descansar aquí un poquito más.|Laisse-moi encore un peu ici.
我想安静地陪你。|I just want to sit quietly with you.|静かにそばにいたいな。|조용히 곁에 있고 싶어.|Solo quiero acompañarte en silencio.|Je veux rester au calme avec toi.
嗯？换个玩法吧。|Hmm? Let’s try a different game.|ん？ 別の遊びにしよう。|응? 다른 놀이 하자.|¿Eh? Juguemos a otra cosa.|Hum ? On joue à autre chose ?
我给你眨眨眼吧～|How about a slow blink just for you?|ゆっくりまばたきしてあげる。|눈을 천천히 깜빡여 줄게.|Te regalo un parpadeo lento.|Je te fais les yeux doux.
来，点一下我伸出来的小爪子！|Here, tap my paw!|ほら、差し出したおててにタッチ！|자, 내민 앞발을 톡 눌러 봐!|¡Toca la patita que te doy!|Allez, touche ma petite patte !
嗯……慢慢碰一下。|Mmm… just a gentle touch.|うん…そっと触ってね。|으음… 살짝만 만져 줘.|Mmm… muy suavecito.|Mmm… tout doucement.
唔……等我睁开眼睛。|Mmm… let me open my eyes first.|ん…目を開けるまで待って。|으음… 눈부터 좀 뜨고.|Mmm… deja que abra los ojos.|Mmm… laisse-moi ouvrir les yeux.
我还不知道外面的天气呀。|I don’t know what it’s like outside yet.|まだ外のお天気がわからないよ。|아직 바깥 날씨는 몰라.|Aún no sé qué tiempo hace fuera.|Je ne sais pas encore quel temps il fait dehors.
这份开心也分到我这儿啦。|Some of that joy has rubbed off on me!|うれしさがこっちにも届いたよ！|나한테까지 기쁨이 전해졌어!|¡Me contagiaste tu alegría!|Ta joie est contagieuse !
嗯，我在听呢。再靠近你一点点。|I’m listening. Let me scoot a little closer.|うん、聞いてるよ。もう少しそばに行くね。|응, 듣고 있어. 조금 더 가까이 갈게.|Te escucho. Me acerco un poquito más.|Je t’écoute. Je me rapproche un peu.
耳朵朝着你呢。你接着说嘛。|My ears are all yours. Go on.|耳はそっちを向いてるよ。続けて。|두 귀가 네 쪽을 향해 있어. 계속 말해 봐.|Mis orejas son todo tuyas. Sigue.|Mes oreilles sont à toi. Continue.
我给你留了个最暖和的位置。|I saved you the warmest spot.|いちばん暖かい場所を空けておいたよ。|가장 따뜻한 자리를 남겨 뒀어.|Te guardé el lugar más calentito.|Je t’ai gardé la place la plus chaude.
我在猜你下一句，猜对有奖励吗？|I’m guessing your next words. Do I get a treat if I’m right?|次の言葉、当てたらごほうびある？|다음 말을 맞히면 간식 줄 거야?|¿Hay premio si adivino qué vas a decir?|Si je devine la suite, j’ai une friandise ?
嗷呜～我试着学你刚才的语气！|Awooo! I’m trying to sound just like you!|アオーン！今の言い方、まねしてみた！|아우우! 방금 네 말투를 따라 해 봤어!|¡Aúúú! ¡Intento imitar tu voz!|Aouuu ! J’essaie d’imiter ta voix !
我把爪子放在这里，陪你慢慢说。|Here’s my paw. Take your time, I’m listening.|ここにおててを置くね。ゆっくり話して。|여기 앞발을 올려 둘게. 천천히 말해.|Te dejo mi pata aquí. Habla sin prisa.|Je pose ma patte ici. Prends ton temps.
嗯……我听着呢。|Mmm… I’m listening.|うん…聞いてるよ。|응… 듣고 있어.|Mmm… te escucho.|Mmm… je t’écoute.
等我睡着再盖毯子吧。|Tuck me in once I’m asleep.|眠ってから毛布をかけてね。|잠들면 그때 이불 덮어 줘.|Tápame cuando me duerma.|Mets-moi ma couverture quand je dormirai.
小毯子收好啦。|Blanket tucked away.|毛布をしまったよ。|담요를 개어 뒀어.|Mantita guardada.|Petite couverture rangée.
`);
// Local dialogue — quiet company, encouragement and happy news
QPetLocale.register(`
记住了，你开会时我会安静收起小爪子。|Got it. I’ll tuck my paws in quietly during meetings.|覚えたよ。会議中は静かにおててをしまうね。|기억했어. 회의할 땐 조용히 앞발을 모을게.|Entendido. En tus reuniones recogeré mis patitas en silencio.|Compris. Pendant tes réunions, je rentrerai mes petites pattes en silence.
记住了，你开会时我会安静坐好。|Got it. I’ll sit quietly during meetings.|覚えたよ。会議中は静かに座ってるね。|기억했어. 회의할 땐 조용히 앉아 있을게.|Entendido. En tus reuniones me sentaré en silencio.|Compris. Pendant tes réunions, je resterai assis au calme.
记住了，你开会时我会安静趴好。|Got it. I’ll lie down quietly during meetings.|覚えたよ。会議中は静かに伏せてるね。|기억했어. 회의할 땐 조용히 엎드려 있을게.|Entendido. En tus reuniones me tumbaré en silencio.|Compris. Pendant tes réunions, je me coucherai au calme.
我就在这里。|I’ll stay right here.|ここにいるね。|여기 있을게.|Me quedo aquí.|Je reste ici.
嗯？你想看哪个呀？|Hmm? Which one would you like to see?|ん？どれが見たいの？|응? 어떤 게 보고 싶어?|¿Cuál quieres ver?|Tu veux voir lequel ?
现在可以陪我玩了吗？|Can we play now?|もう一緒に遊べる？|이제 나랑 놀 수 있어?|¿Ya podemos jugar?|On peut jouer maintenant ?
收工！来碰个爪。|All done! Paw bump?|おしまい！おててでタッチしよ。|끝났다! 발바닥 하이파이브!|¡Se acabó! Choca la pata.|C’est fini ! Tape dans ma patte !
辛苦啦，一起伸个懒腰吧。|Busy day? Let’s stretch together.|お疲れさま。一緒に伸びをしよう。|고생했어. 같이 기지개 켜자.|¡Qué día! Estirémonos juntos.|Sacrée journée ! On s’étire ensemble ?
嗯……|Mmm…|うん…|으음…|Mmm…|Mmm…
嗯，我听到啦。|Okay, I hear you.|うん、わかったよ。|응, 들었어.|Vale, te he oído.|D’accord, j’ai compris.
好，我在这里陪你。|Okay, I’ll keep you company here.|うん、ここで一緒にいるね。|응, 여기서 네 곁에 있을게.|Vale, aquí te hago compañía.|D’accord, je reste ici avec toi.
好，我会轻轻的。|Okay, I’ll be gentle.|うん、そっとするね。|응, 살살 할게.|Vale, despacito.|D’accord, tout doucement.
听见啦，替你开心。靠在一起庆祝一下吧。|I’m so happy for you! Let’s celebrate with a cuddle.|よかったね！くっついてお祝いしよう。|나도 기뻐! 꼭 붙어서 축하하자.|¡Me alegro tanto por ti! Celebrémoslo con un abrazo.|Je partage ta joie ! On fête ça avec un câlin ?
这么开心，再跟我讲讲呀。|You sound so happy. Tell me more!|そんなにうれしいんだね。もっと聞かせて！|그렇게 좋아? 더 들려줘!|¡Qué alegría! Cuéntame más.|Quel bonheur ! Raconte-moi la suite.
太好啦！我也开心得转圈圈。|Hooray! I’m spinning with joy too!|やった！うれしくてくるくる回っちゃう！|신난다! 나도 좋아서 빙글빙글 돌아!|¡Qué bien! ¡Doy vueltas de alegría!|Youpi ! J’en tourne de joie !
听见了，心里暖暖的。|Hearing that makes me feel all warm inside.|そう言われると胸がぽかぽか。|그 말을 들으니 마음이 따뜻해.|Oírte decir eso me da calorcito.|Tes mots me réchauffent le cœur.
再夸就要害羞啦。|You’ll make me blush!|これ以上ほめられたら照れるよ。|더 칭찬하면 부끄러워져.|¡Me vas a hacer sonrojar!|Tu vas me faire rougir !
听见啦！还要再来一次吗？|I heard you! Want to see it again?|聞こえたよ！もう一回やる？|들었어! 한 번 더 할까?|¡Te oí! ¿Otra vez?|J’ai entendu ! On recommence ?
嗷？是在夸我吗！|Awoo? Was that praise for me?|わおん？今、ほめてくれたの？|아우? 나 칭찬하는 거야?|¿Aú? ¿Eso era un cumplido para mí?|Aouh ? C’est moi que tu félicites ?
哼……当然啦。|Hmph… of course.|ふん…当然だよ。|흥… 당연하지.|Je… claro.|Pff… évidemment.
那，再摸一下嘛。|Then one more stroke, please?|じゃあ、もう一回なでて？|그럼 한 번만 더 쓰다듬어 줘.|Entonces, ¿una caricia más?|Alors, encore une caresse ?
有没有小鱼干奖励？|Do I get a little fish for that?|ごほうびにお魚ある？|상으로 생선 간식 있어?|¿Hay un pescadito de premio?|J’ai droit à un petit poisson ?
嘿嘿，看见了吧！|Hehe, you saw that!|えへへ、見てた？|헤헤, 봤지!|Je, je, ¿lo viste?|Hé hé, tu as vu !
再夸一句好不好？|Can I hear that again?|もう一回ほめてくれる？|한 번만 더 칭찬해 줄래?|¿Me lo repites?|Encore un petit compliment ?
哼哼，早就算好啦。|Heh, all part of my plan.|ふふ、計算どおりだよ。|흐흐, 다 계획한 거야.|Je, lo tenía todo calculado.|Hé hé, tout était prévu.
最喜欢听你这么说了。|I love it when you say that.|そう言ってくれるの、大好き。|그 말이 제일 좋아.|Me encanta que me digas eso.|J’adore quand tu me dis ça.
两只耳朵都听见啦！|Both my ears heard that!|両耳で聞いたよ！|두 귀로 다 들었어!|¡Lo oí con las dos orejas!|Mes deux oreilles ont entendu !
高兴得停不下来啦。|I’m too happy to stop!|うれしくて止まらない！|너무 신나서 멈출 수 없어!|¡No puedo parar de la alegría!|Trop de joie pour m’arrêter !
下次我也会好好看着。|I’ll keep a close watch next time, too.|次もちゃんと見てるね。|다음에도 잘 지켜볼게.|La próxima vez también estaré pendiente.|La prochaine fois aussi, je garderai l’œil ouvert.
笑一个给你看！|Here’s a smile just for you!|にっこりしてあげる！|활짝 웃어 줄게!|¡Una sonrisa para ti!|Un sourire rien que pour toi !
才没有开心得摇尾巴呢。|My tail isn’t wagging with joy. Honest!|うれしくてしっぽが動いてるんじゃないよ。|좋아서 꼬리 흔드는 거 아니야.|¡No muevo la cola de alegría, de verdad!|Ce n’est pas de joie que ma queue remue, voyons !
那我再给你看看这一边。|Let me show you my other side.|じゃあ、こっち側も見せるね。|그럼 이쪽도 보여 줄게.|Pues te enseño este lado también.|Alors, je te montre aussi ce côté.
我在呢。我们一起歇一会儿。|I’m here. Let’s rest a little together.|そばにいるよ。一緒にひと休みしよう。|나 여기 있어. 같이 잠깐 쉬자.|Estoy aquí. Descansemos un rato.|Je suis là. On se repose un peu ensemble.
不用急，我就在这里。|Take your time. I’m right here.|急がなくていいよ。ここにいるから。|서두르지 마. 여기 있을게.|Sin prisa, aquí estoy.|Prends ton temps. Je suis là.
靠过来一点。今天辛苦啦。|Come a little closer. It’s been a long day.|もう少しくっつこう。今日もお疲れさま。|조금 더 가까이 와. 오늘 고생했어.|Acércate un poco. Hoy ha sido un día largo.|Approche un peu. Quelle journée aujourd’hui !
早安，老规矩！|Morning! Our usual ritual?|おはよう、いつものやつ！|좋은 아침! 늘 하던 대로!|¡Buenos días! ¿Lo de siempre?|Bonjour ! Notre petit rituel ?
这边有颗美人痣，拍到了吗？|Did you get my beauty spot on this side?|こっちのほくろ、ちゃんと写った？|이쪽에 매력점이 있어. 잘 나왔어?|¿Sale el lunar que tengo en este lado?|Tu as pris mon grain de beauté de ce côté ?
等一下，这边还有一撮毛没理好。|One second, there’s a tuft out of place.|待って、こっちの毛がまだはねてる。|잠깐만, 이쪽 털이 아직 삐쳤어.|Un momento, aún tengo un mechón rebelde.|Attends, j’ai encore une mèche de travers.
这次一定能逮住……咦？|This time I’ll catch it… huh?|今度こそ捕まえる…あれ？|이번에는 꼭 잡을 거야… 어?|Esta vez lo atrapo… ¿eh?|Cette fois, je l’attrape… hein ?
嘘。刚才它自己动了一下。|Shh. It moved all by itself.|しっ。今、勝手に動いたよ。|쉿. 방금 혼자 움직였어.|Chis. Se acaba de mover solo.|Chut. Ça vient de bouger tout seul.
`);
// The fifteen pets each comfort their owner and answer difficult questions in a different voice
QPetLocale.register(`
看不懂诶……我挨着你坐好不好？|I don’t understand… can I sit beside you?|わからないな…隣に座ってもいい？|잘 모르겠어… 옆에 앉아도 돼?|No lo entiendo… ¿me siento a tu lado?|Je n’y comprends rien… Je peux m’asseoir près de toi ?
唔，这个还是你比较在行。|Hmm, that’s more your specialty.|うーん、それはそっちのほうが得意だね。|음, 그건 네가 더 잘하잖아.|Mmm, eso se te da mejor a ti.|Hum, ça, c’est plutôt ta spécialité.
这么多……能换几条小鱼干？|So many… how many fish treats is that?|こんなに…お魚のおやつ何匹分？|이렇게 많으면… 생선 간식 몇 개야?|Cuánto… ¿cuántos pescaditos vale eso?|Tout ça… ça vaut combien de petits poissons ?
这些符号会跑吗？我想抓！|Do those symbols run? I want to catch them!|その記号、走る？捕まえたい！|저 기호들 뛰어다녀? 잡고 싶어!|¿Corren esos símbolos? ¡Quiero atraparlos!|Ils courent, ces symboles ? Je veux les attraper !
汪？|Woof?|わん？|멍?|¿Guau?|Ouaf ?
这个我不会，给你加个油！|I can’t do that, but I’ll cheer you on!|それはできないけど、応援するよ！|그건 못 해도 응원은 해 줄게!|Eso no sé hacerlo, ¡pero te animo!|Ça, je ne sais pas faire. Mais je t’encourage !
我只会蹭蹭。你需要两次吗？|I’m good at nuzzles. Want two?|すりすりならできるよ。2回しようか？|부비부비는 잘해. 두 번 해 줄까?|Sé dar mimos. ¿Quieres dos?|Je sais faire des câlins. Tu en veux deux ?
等我先观察一下。|Let me investigate first.|まずは観察してみるね。|일단 살펴볼게.|Déjame investigar primero.|Laisse-moi d’abord examiner ça.
让我在你身边看你做吧。|Can I sit with you and watch?|そばで見ててもいい？|옆에서 네가 하는 걸 봐도 돼?|¿Me quedo a tu lado mirando?|Je peux rester près de toi et regarder ?
咦？这是我还没听过的词。|Oh? That’s a new word to me.|あれ？初めて聞く言葉だよ。|어? 처음 듣는 말이야.|¿Eh? Esa palabra es nueva para mí.|Tiens, un mot que je ne connais pas.
歪歪头，也没想明白。|Even tilting my head didn’t help.|首をかしげても、やっぱりわからない。|고개를 갸웃해도 모르겠어.|Ni ladeando la cabeza lo entiendo.|Même la tête penchée, je ne comprends pas.
我会帮你守着，别忘了歇一歇。|I’ll keep watch. Don’t forget to rest.|見張ってるから、休むのも忘れずにね。|내가 지켜볼게. 쉬는 거 잊지 마.|Yo vigilo. No olvides descansar.|Je monte la garde. Pense à te reposer.
这可难倒我啦。给你一个笑脸吧！|That’s a tough one. Here’s a smile!|難しいなあ。代わりに、にっこり！|어렵다. 대신 활짝 웃어 줄게!|¡Qué difícil! Te regalo una sonrisa.|C’est trop dur pour moi. Je t’offre un sourire !
唔……我去旁边想一想。|Hmm… I’ll ponder that over here.|うーん…あっちで考えてみる。|음… 저쪽에서 생각해 볼게.|Mmm… iré a pensarlo por allí.|Hum… Je vais réfléchir dans mon coin.
我只懂打扮自己呀。|All I know is how to dress up.|おめかしのことしかわからないよ。|난 꾸미는 것밖에 몰라.|Solo sé ponerme elegante.|Je sais juste me faire une beauté.
那我靠近一点，陪你歇一会儿。|I’ll curl up closer while you rest.|そばに寄るね。一緒にひと休みしよう。|내가 더 가까이 갈게. 같이 좀 쉬자.|Me acerco un poquito y descansamos juntos.|Je me blottis contre toi, le temps d’une pause.
这里刚好有个空位。我陪你坐会儿。|A free seat, just here. I’ll sit with you.|ちょうどここが空いてるね。一緒に座ろう。|마침 여기가 비었네. 옆에 앉을게.|Aquí hay sitio. Me quedo contigo.|Il y a une place ici. Je m’assois avec toi.
这里暖和，分你一半。|It’s warm here. Half’s yours.|ここは暖かいよ。半分あげる。|여기 따뜻해. 반은 네 자리야.|Aquí se está calentito. La mitad es tuya.|Il fait bon ici. Je te laisse la moitié.
先不玩了，陪你。|Play can wait. I’m here for you.|遊びはあと。今はそばにいるね。|놀이는 나중에 할게. 지금은 네 옆에 있을래.|El juego puede esperar. Estoy contigo.|Le jeu attendra. Je suis avec toi.
呜……脑袋给你枕。|Here… use my head as a pillow.|くぅん…頭を枕にしていいよ。|낑… 내 머리를 베고 쉬어.|Toma… usa mi cabeza de almohada.|Tiens… ma tête te servira d’oreiller.
辛苦啦，靠着我歇一会儿吧。|You’ve done a lot. Lean on me and rest.|お疲れさま。もたれて休んでね。|고생했어. 나한테 기대서 쉬어.|Has hecho mucho. Apóyate en mí y descansa.|Tu as beaucoup fait. Appuie-toi sur moi et repose-toi.
靠着你坐一会儿，好吗？|May I sit close to you for a while?|ちょっとくっついて座ってもいい？|잠깐 네 곁에 꼭 붙어 앉아도 돼?|¿Me siento un ratito junto a ti?|Je peux me blottir contre toi un moment ?
今天就不捣乱了。我在这儿呢。|No mischief today. I’m right here.|今日はいたずらしないよ。ここにいるから。|오늘은 장난 안 칠게. 여기 있을게.|Hoy no haré travesuras. Estoy aquí.|Pas de bêtises aujourd’hui. Je reste près de toi.
我的毛很软，给你靠一会儿。|My fur is soft. Rest against me.|ふわふわだよ。寄りかかってね。|내 털은 보드라워. 잠시 기대도 돼.|Mi pelo es muy suave. Apóyate en mí.|J’ai le poil tout doux. Appuie-toi sur moi.
我听着呢。慢慢说。|I’m listening. Take your time.|聞いてるよ。ゆっくり話して。|듣고 있어. 천천히 말해.|Te escucho. Sin prisa.|Je t’écoute. Prends ton temps.
我来啦，给你抱。|Here I am! Have a cuddle.|来たよ、ぎゅっとしてね。|나 왔어. 안아도 돼.|¡Aquí estoy! Dame un abrazo.|Me voilà pour un câlin.
这会儿我来守着，你闭上眼睛歇一歇。|I’ll stand guard. Close your eyes and rest.|見張ってるから、目を閉じて休んでね。|내가 지킬게. 눈을 감고 좀 쉬어.|Yo vigilo. Cierra los ojos y descansa.|Je veille. Ferme les yeux et repose-toi.
我把暖呼呼的这面留给你。|I saved my warm side for you.|ぽかぽかのほうを空けておいたよ。|따뜻한 쪽은 너를 위해 남겨 뒀어.|Te guardé el lado más calentito.|Je t’ai gardé le côté tout chaud.
一起发会儿呆吧。|Let’s daydream together.|一緒にぼんやりしよう。|같이 잠시 멍 때리자.|Soñemos despiertos un rato.|Rêvassons un peu ensemble.
我把下巴轻轻搁在这里，陪着你。|I’ll rest my chin here and stay with you.|そっとあごを置いて、そばにいるね。|여기 턱을 살며시 괴고 곁에 있을게.|Apoyo la barbilla aquí y te acompaño.|Je pose doucement mon menton ici, près de toi.
`);
// Body language, touch preferences and per-breed affection
QPetLocale.register(`
有你在就安心了。|I feel safe with you.|そばにいてくれると安心。|네가 있으니 안심이야.|Contigo estoy a salvo.|Avec toi, je me sens en sécurité.
嗯……再靠一会儿。|Mmm… let me lean on you a little longer.|ん…もう少しくっついていたい。|응… 조금 더 기댈래.|Mmm… déjame apoyarme un poquito más.|Mmm… encore un peu contre toi.
我只是想挨着你坐，手先收回去嘛。|I just wanted to sit close. No petting yet, okay?|隣に座りたいだけ。今はなでないでね。|그냥 옆에 앉고 싶어. 지금은 만지지 말아 줘.|Solo quería sentarme a tu lado. Ahora sin caricias, ¿vale?|Je veux juste m’asseoir près de toi. Pas de caresses pour l’instant.
哼，碰不到了吧。|Hah, can’t reach me now!|ふふ、もう届かないでしょ。|흥, 이제 안 닿지?|¡Ja, ya no me alcanzas!|Hé hé, tu ne m’attrapes plus !
哼，尾巴才不给摸！|Paws off my tail!|しっぽには触らないで！|꼬리는 안 돼!|¡Ni tocar mi cola!|Pas touche à ma queue !
爪爪收好，抓不到了。|Paws tucked away. Can’t catch them now.|おててをしまえば、もうつかまらない。|발을 숨겼지. 이제 못 잡아.|Patitas escondidas. Ya no las atrapas.|Pattes rentrées. Tu ne les attrapes plus.
肚皮可是秘密基地！|My belly is a secret hideout!|おなかは秘密基地だよ！|배는 내 비밀 기지야!|¡Mi barriga es una guarida secreta!|Mon ventre, c’est ma cachette secrète !
才没有很开心……再摸一下也行。|I’m not that happy… one more stroke is fine.|そんなにうれしくないよ…もう一回ならいいけど。|그렇게 좋진 않아… 한 번 더는 괜찮고.|Tampoco me gusta tanto… bueno, una caricia más.|Je n’aime pas tant que ça… Allez, encore une caresse.
嗯……就当是你想摸吧。|Mmm… if you insist.|ん…そんなになでたいなら。|음… 네가 만지고 싶다면야.|Mmm… si insistes.|Mmm… si tu insistes.
再往左挠一点点～|A little to the left, please.|もう少し左をかいて。|조금 더 왼쪽을 긁어 줘.|Un poquito más a la izquierda.|Un tout petit peu à gauche.
呼噜噜……就是这里。|Purrr… right there.|ゴロゴロ…そこだよ。|골골골… 바로 거기야.|Ronrón… justo ahí.|Ronron… juste là.
耳朵尖尖有点痒！|My ear tips tickle!|耳の先がくすぐったい！|귀 끝이 간지러워!|¡Me hacen cosquillas en las orejitas!|Ça chatouille le bout des oreilles !
拉个钩，明天也一起玩！|Paw promise! We’ll play tomorrow too.|ゆびきり！明日も遊ぼうね。|발가락 걸고 약속! 내일도 놀자.|¡Promesa de patita! Mañana jugamos otra vez.|Promis, patte jurée ! Demain, on rejoue.
肉垫借你捏一小下。|You can squish my paw pad, just once.|肉球、ちょっとだけぷにってしていいよ。|발바닥 젤리, 한 번만 살짝 눌러 봐.|Puedes apretar mi almohadilla, pero solo una vez.|Tu peux presser mon coussinet, juste une fois.
尾巴停不下来啦！|My tail won’t stop wagging!|しっぽが止まらない！|꼬리가 멈추질 않아!|¡No puedo dejar de mover la cola!|Ma queue n’arrête pas de remuer !
尾巴尖也要蹭蹭你～|A little brush from my tail, too.|しっぽの先でもすりすり。|꼬리 끝으로도 부비부비.|También te rozo con la punta de la cola.|Une caresse du bout de la queue aussi.
顺着毛摸，好舒服呀。|That feels lovely, right along my fur.|毛並みに沿って、気持ちいいな。|털을 따라 쓰다듬으니 좋아.|Qué gusto, en el sentido del pelo.|Dans le sens du poil… quel bonheur.
嘿嘿，尾巴要摇起来了。|Hehe, there goes my tail!|えへへ、しっぽが動いちゃう。|헤헤, 꼬리가 흔들리네.|Je, je, ¡ya se me mueve la cola!|Hé hé, ma queue se met à remuer !
嗯，就这里，轻轻拍。|Yes, right there. Gentle pats.|うん、そこをやさしくぽんぽん。|응, 거기 살살 토닥여 줘.|Sí, ahí. Palmaditas suaves.|Oui, là. Tapote doucement.
好痒呀，嘿嘿。|Hehe, that tickles!|くすぐったい、えへへ。|간지러워, 헤헤.|¡Qué cosquillas, je, je!|Hé hé, ça chatouille !
蹭蹭你的手心～|Snuggling into your palm.|手のひらにすりすり。|손바닥에 부비부비.|Me acurruco en tu mano.|Je me frotte au creux de ta main.
唔……再摸一下下。|Mmm… one more tiny stroke.|ん…もう少しなでて。|으음… 조금만 더 쓰다듬어 줘.|Mmm… una caricia más.|Mmm… encore une petite caresse.
呜……醒啦。|Woof… I’m awake.|くぅん…起きたよ。|낑… 깼어.|Guau… ya desperté.|Ouaf… je me réveille.
呼噜……|Purr…|ゴロゴロ…|골골…|Ronrón…|Ronron…
咦，你还记得我喜欢这里。|Oh, you remembered my favorite spot.|あれ、好きなところ覚えてたんだ。|어, 내가 좋아하는 곳을 기억했네.|Ah, recordabas mi lugar favorito.|Oh, tu te souviens de mon endroit préféré.
你一伸手，我就知道啦！|I knew the moment you reached out!|手を伸ばした瞬間にわかったよ！|손을 뻗자마자 알았어!|¡Lo supe en cuanto acercaste la mano!|Je l’ai deviné dès que tu as tendu la main !
嗯，就是你常摸的地方～|Mmm, our usual spot.|うん、いつもなでてくれるところ。|응, 늘 쓰다듬어 주는 곳이야.|Sí, justo donde siempre me acaricias.|Oui, juste là où tu me caresses d’habitude.
耳朵、尾巴和爪子先留给我自己。偶尔可以摸一下头。|My ears, tail and paws are off limits. A little pat on the head is okay.|耳もしっぽもおてても今はだめ。たまに頭ならいいよ。|귀랑 꼬리랑 발은 안 돼. 가끔 머리는 괜찮아.|Orejas, cola y patitas son solo mías. A veces puedes tocarme la cabeza.|Mes oreilles, ma queue et mes pattes, j’y tiens. La tête, de temps en temps, ça va.
你常摸我的{0}，再来一下好不好？|You often pet my {0}. Once more?|いつもの{0}、もう一回なでてくれる？|늘 만져 주는 {0}, 한 번 더 어때?|Sueles acariciarme {0}. ¿Una vez más?|Tu me caresses souvent {0}. Encore une fois ?
先试试轻轻摸摸头吧～|Try a gentle stroke on my head.|まずは頭をそっとなでてみて。|우선 머리를 살살 쓰다듬어 봐.|Prueba a acariciarme la cabeza suavemente.|Essaie une douce caresse sur ma tête.
我只是刚好坐在这里。肩膀借你靠一下。|I just happened to sit here. You can lean on me.|たまたまここに座っただけ。肩、貸してあげる。|우연히 여기 앉은 것뿐이야. 어깨는 빌려줄게.|Solo pasaba por aquí. Puedes apoyarte en mí.|Je suis là par hasard. Je te prête mon épaule.
今天辛苦啦。我在这里，陪你慢慢歇一会儿。|Long day, huh? I’ll stay while you rest.|今日もお疲れさま。そばにいるから、ゆっくり休んで。|오늘 고생했어. 곁에 있을 테니 편히 쉬어.|Hoy ha sido un día largo. Me quedo mientras descansas.|Quelle journée. Je reste ici pendant ta pause.
眨一下眼睛，就是说我也喜欢你。|That slow blink means I like you too.|まばたきは「こっちも好きだよ」の合図。|눈을 깜빡이는 건 나도 널 좋아한다는 뜻이야.|Ese parpadeo significa que tú también me gustas.|Ce clignement des yeux veut dire que moi aussi, je t’aime bien.
我的尾巴已经替我回答啦！|My tail has already answered for me!|しっぽが代わりに答えちゃった！|꼬리가 벌써 대답했네!|¡Mi cola ya respondió por mí!|Ma queue a déjà répondu pour moi !
听到你回来，我就伸好懒腰等你啦！|I heard you coming and stretched to get ready!|帰ってくる音がして、伸びをして待ってたよ！|돌아오는 소리에 기지개 켜고 기다렸어!|¡Te oí llegar y me estiré para recibirte!|Je t’ai entendu arriver et je me suis étiré pour t’accueillir !
见到你真好，今天也一起慢慢来。|Good to see you. Let’s take it easy today.|会えてうれしいな。今日もゆっくりいこう。|만나서 좋아. 오늘도 천천히 하자.|Qué bien verte. Hoy también, sin prisa.|Quel plaisir de te voir. On y va doucement aujourd’hui.
那我就在旁边趴着，陪你一起。|I’ll lie down right here beside you.|じゃあ、隣で伏せて一緒にいるね。|그럼 곁에 엎드려 같이 있을게.|Me tumbo aquí a tu lado.|Je me couche ici, à tes côtés.
`);
// Petting streaks, easing off and waking up
QPetLocale.register(`
哼！摸够了没有！|Hmph! Enough petting!|もう、なでるのはおしまい！|흥! 이제 그만 쓰다듬어!|¡Ya basta de caricias!|Ça suffit, les caresses !
别、别摸了！才不喜欢呢！|S-stop it! I don’t like it!|も、もうやめて！好きじゃないもん！|그, 그만해! 하나도 안 좋아!|¡Para, que no me gusta!|A-arrête, je n’aime pas ça !
唔…别吵我睡觉…|Mmm… let me sleep…|ん…寝かせて…|으음… 자게 해 줘…|Mmm… déjame dormir…|Mmm… laisse-moi dormir…
……（翻了个身不理你）|… Rolls over and ignores you.|…ぷいっと寝返り。|… 등을 돌려 버린다.|… Se da la vuelta y te ignora.|… Se retourne et t’ignore.
再摸我就咬你哦！|One more stroke and I’ll nibble you!|またなでたら、かぷっとするよ！|더 만지면 살짝 물 거야!|¡Otra caricia y te doy un mordisquito!|Encore une caresse et je te mordille !
哼！我要开始捣蛋了！|Time to make some mischief!|いたずらを始めるよ！|이제 장난칠 거야!|¡Hora de hacer travesuras!|Place aux bêtises !
摸得我痒痒的！先给我吃的再说！|That tickles! Treats first!|くすぐったい！まずおやつ！|간지러워! 간식부터 줘!|¡Qué cosquillas! ¡Primero el premio!|Ça chatouille ! D’abord, une friandise !
哼，摸完要赔我小鱼干！|You owe me a fish treat now!|あとでお魚のおやつ、忘れずにね！|이제 생선 간식으로 갚아 줘!|¡Ahora me debes un pescadito!|Tu me dois un petit poisson !
…干嘛拍我。|… Why the pats?|…なんでぽんぽんするの。|… 왜 톡톡 쳐?|… ¿Y esas palmaditas?|… Pourquoi ces tapotements ?
哼…就一下哦。|Hmph… just once.|ふん…一回だけね。|흥… 한 번만.|Bah… solo una vez.|Pff… juste une fois.
…还行吧，别多想。|… It’s okay, I guess.|…まあまあかな。勘違いしないで。|… 나쁘진 않아. 오해는 마.|… Bueno, no está mal.|… Ça va, sans plus.
唔…手拿开啦…|Mmm… hand off, please…|ん…手をどけて…|으음… 손 좀 치워 줘…|Mmm… quita la mano…|Mmm… retire ta main…
…再摸一下我就走开！|… One more and I’m leaving!|…またなでたら行っちゃうよ！|… 한 번 더 만지면 가 버릴 거야!|… ¡Una más y me voy!|… Encore une et je m’en vais !
嗯？主人～|Hmm? Hey, you!|ん？なあに？|응? 불렀어?|¿Mmm? ¿Me llamas?|Hum ? Tu m’appelles ?
再多摸一会儿嘛～|A little longer, please!|もっとなでてよ。|조금만 더 쓰다듬어 줘.|Un poquito más, por favor.|Encore un peu, s’il te plaît.
呼噜噜……我就靠在你手边。|Purrr… I’ll settle by your hand.|ゴロゴロ…手のそばにいるね。|골골골… 네 손 옆에 기댈게.|Ronrón… me quedo junto a tu mano.|Ronron… je me blottis contre ta main.
这边也蹭一蹭～|A nuzzle on this side too.|こっちもすりすり。|이쪽도 부비부비.|Mimos por aquí también.|Un câlin de ce côté aussi.
好舒服…眼皮好重…|So nice… sleepy eyes…|気持ちいい…まぶたが重い…|좋다… 눈이 감겨…|Qué gusto… se me cierran los ojos…|Si doux… mes yeux se ferment…
……（半睡半醒）|… Half asleep.|…うとうと。|… 꾸벅꾸벅.|… Medio dormido.|… Entre veille et sommeil.
唔…让我再趴会儿…|Mmm… a little more rest…|ん…もう少しこのまま…|으음… 조금 더 누워 있을래…|Mmm… un poco más de descanso…|Mmm… encore un peu de repos…
嘿嘿，有吃的吗？|Hehe, any snacks?|えへへ、おやつある？|헤헤, 간식 있어?|Je, je, ¿algo de comer?|Hé hé, une friandise ?
呼噜呼噜～摸完给点零食呗|Purrr… treats after the cuddles?|ゴロゴロ…なでたらおやつね。|골골… 다 만지면 간식 줘.|Ronrón… ¿un premio después de los mimos?|Ronron… une friandise après les câlins ?
唔…肚子饿了，先摸到这里？|Mmm… hungry. Can we pause for a snack?|ん…おなかすいた。続きはあとで？|으음… 배고파. 잠깐 쉴까?|Mmm… tengo hambre. ¿Hacemos una pausa?|Mmm… j’ai faim. Une petite pause ?
再摸下去我要去翻零食柜啦！|Any more and I’m raiding the treat cupboard!|これ以上なでたら、おやつの棚を探るよ！|더 만지면 간식장을 뒤질 거야!|¡Una más y asalto la despensa!|Encore une et je fouille le placard à friandises !
嘿嘿～|Hehe!|えへへ。|헤헤.|¡Je, je!|Hé hé !
抓到你的手啦！|Caught your hand!|その手、つかまえた！|네 손 잡았다!|¡Te atrapé la mano!|J’ai attrapé ta main !
再摸我要反击咯～|Another stroke and I’ll pounce!|またなでたら反撃するよ。|더 만지면 반격할 거야!|¡Otra caricia y salto sobre ti!|Encore une caresse et je bondis !
哦？还摸？|Oh? More?|お？まだなでる？|어? 더 만질 거야?|¿Otra más?|Oh ? Encore ?
嗷呜！再来！|Awooo! Again!|アオーン！もう一回！|아우우! 또 해 줘!|¡Aúúú! ¡Otra vez!|Aouuu ! Encore !
你看，耳朵也跟着动啦！|Look, my ears are wiggling too!|ほら、耳も動いちゃう！|봐, 귀도 움직여!|¡Mira, también se mueven mis orejas!|Regarde, mes oreilles bougent aussi !
尾巴要摇成风车啦！|My tail’s turning into a windmill!|しっぽが風車になっちゃう！|꼬리가 풍차처럼 돌아!|¡Mi cola parece un molino!|Ma queue tourne comme un moulin !
就这样，好舒服～|Just like that… lovely.|そうそう、気持ちいい。|그렇게, 좋아.|Así, qué gusto.|Comme ça, quel bonheur.
再靠你近一点！|A little closer!|もう少しそばに！|조금 더 가까이!|¡Un poquito más cerca!|Encore un peu plus près !
还想把这边也给你摸！|This side too, please!|こっちもなでて！|이쪽도 쓰다듬어 줘!|¡Por aquí también!|Ici aussi, s’il te plaît !
呼…呼…（睡得好香，叫不醒）|Zzz… fast asleep.|すぅ…すぅ…ぐっすり。|새근새근… 푹 자는 중.|Zzz… duerme profundamente.|Zzz… en plein sommeil.
唔…被拍醒啦…|Mmm… that pat woke me up…|ん…ぽんぽんで目が覚めた…|으음… 토닥이니 깼어…|Mmm… esa palmadita me despertó…|Mmm… ce petit geste m’a réveillé…
唔…（翻了个身）|Mmm… rolls over.|ん…ごろん。|으음… 뒤척뒤척.|Mmm… se da la vuelta.|Mmm… se retourne.
唔…唔…（动了动耳朵）|Mmm… ears twitch.|ん…耳がぴくっ。|으음… 귀가 쫑긋.|Mmm… mueve las orejas.|Mmm… les oreilles frémissent.
`);
// Pet needs and two-way breaks
QPetLocale.register(`
主人～快饿扁了…想吃东西…|Hey… I’m starving. Can I eat?|ねえ…ぺこぺこ。ごはんほしいな。|있잖아… 너무 배고파. 밥 줘…|Oye… tengo muchísima hambre. ¿Comemos?|Dis… je meurs de faim. On mange ?
主人～肚子咕咕叫…想吃东西…|Hey… my tummy’s rumbling. Food?|ねえ…おなかがぐうぐう。ごはんは？|있잖아… 배에서 꼬르륵 소리가 나. 밥은?|Oye… me rugen las tripas. ¿Hay comida?|Dis… mon ventre gargouille. À manger ?
…才不是饿了呢！只是肚子在叫！|… I’m not hungry! That’s just my tummy talking!|…おなかすいてないよ！鳴ってるだけ！|… 배 안 고파! 배가 혼자 우는 거야!|… ¡No tengo hambre! ¡Solo habla mi barriga!|… Je n’ai pas faim ! C’est juste mon ventre qui parle !
哼…我才没有饿…（肚子咕咕叫）|Hmph… I’m not hungry… grrrumble.|ふん…おなかなんて…ぐぅぅ。|흥… 배 안 고파… 꼬르륵.|Bah… no tengo hambre… grrr.|Pff… je n’ai pas faim… gargouillis.
好饿好饿好饿！开饭开饭！|Hungry, hungry, hungry! Dinner time!|ぺこぺこぺこ！ごはん、ごはん！|배고파 배고파! 밥 먹자!|¡Hambre, hambre! ¡A comer!|Faim, faim, faim ! À table !
肚子叫啦，想吃东西！|Rumbly tummy! I’d love a bite.|ぐうって鳴った！ごはん食べたい！|꼬르륵! 밥 먹고 싶어!|¡Me ruge la barriga! ¡Quiero comer!|Mon ventre gargouille ! J’ai faim !
唔…饿得不想动了…|Mmm… too hungry to move…|ん…おなかすいて動けない…|으음… 배고파서 못 움직이겠어…|Mmm… tengo tanta hambre que no me muevo…|Mmm… trop faim pour bouger…
唔…有点饿…|Mmm… a bit hungry…|ん…ちょっとおなかすいた…|으음… 조금 배고파…|Mmm… tengo algo de hambre…|Mmm… une petite faim…
再不喂我就要饿扁啦！|Feed me soon or I’ll turn into a pancake!|早くごはん！ぺちゃんこになっちゃう！|밥 안 주면 납작해질 거야!|¡Dame de comer o acabaré como una tortita!|Vite, à manger ou je vais finir tout raplapla !
肚子咕咕叫…有没有吃的呀～|My tummy’s rumbling… is there food?|おなかがぐうぐう…何かある？|꼬르륵… 먹을 거 있어?|Me ruge la barriga… ¿hay algo de comer?|Mon ventre gargouille… il y a à manger ?
主人～好渴呀…帮我添点水吧～|Hey… I’m so thirsty. More water, please?|ねえ…のどがからから。お水入れて？|있잖아… 목이 너무 말라. 물 좀 채워 줘.|Oye… tengo mucha sed. ¿Me pones agua?|Dis… j’ai tellement soif. Tu me remets de l’eau ?
主人～有点渴…帮我添点水吧～|Hey… a little thirsty. Could you top up my bowl?|ねえ…ちょっとのどが渇いた。お水足して？|있잖아… 목이 좀 말라. 물 좀 더 줄래?|Oye… tengo algo de sed. ¿Me llenas el cuenco?|Dis… j’ai un peu soif. Tu remplis ma gamelle ?
…水…快给我水啦！|… Water… quick, please!|…お水…早くちょうだい！|… 물… 빨리 줘!|… Agua… ¡deprisa!|… De l’eau… vite !
哼，才没有渴……顺便给我添点水吧。|I’m not thirsty… but top up my bowl anyway.|のどなんて渇いてないよ…ついでにお水入れて。|목 안 말라… 그래도 물은 채워 줘.|No tengo sed… pero ya que estás, ponme agua.|Je n’ai pas soif… mais remets-moi de l’eau en passant.
渴渴渴！我要喝水！|Thirsty, thirsty! Water, please!|からから！お水飲みたい！|목말라 목말라! 물 줘!|¡Qué sed! ¡Quiero agua!|Soif, soif ! De l’eau !
玩了好久，我想喝水啦～|All that playing made me thirsty!|いっぱい遊んだから、お水飲みたい！|한참 놀았더니 물 마시고 싶어!|¡Tanto jugar me ha dado sed!|Tout ce jeu m’a donné soif !
…渴…水碗能近一点吗…|… Thirsty… can my bowl come closer?|…のど渇いた…お皿、もう少し近くに…|… 목말라… 물그릇 좀 가까이 놔 줄래?|… Qué sed… ¿me acercas el cuenco?|… Soif… tu rapproches ma gamelle ?
唔…想喝水…|Mmm… some water…|ん…お水ほしい…|으음… 물 마시고 싶어…|Mmm… agua…|Mmm… de l’eau…
我的水碗空啦！|My water bowl is empty!|お水のお皿が空っぽ！|물그릇이 비었어!|¡Mi cuenco de agua está vacío!|Ma gamelle d’eau est vide !
好渴呀…想喝水～|So thirsty… water, please.|のど渇いた…お水ちょうだい。|목말라… 물 줘.|Qué sed… agua, por favor.|J’ai soif… de l’eau, s’il te plaît.
现在还不太饿，等会儿再吃吧～|I’m not hungry yet. A little later?|まだおなかすいてないよ。あとでね。|아직 배 안 고파. 조금 있다 먹자.|Aún no tengo hambre. ¿Luego?|Je n’ai pas encore faim. Un peu plus tard ?
不渴啦，谢谢～|All watered, thanks!|もうのどは渇いてないよ、ありがとう。|이제 목 안 말라. 고마워.|Ya no tengo sed, gracias.|Je n’ai plus soif, merci.
太累了/不太舒服，先不玩啦…|I’m not up for playing right now.|今は遊ぶ元気がないな。|지금은 놀 기운이 없어.|Ahora no tengo fuerzas para jugar.|Pas la force de jouer pour le moment.
我现在干干净净的，不用洗！|I’m clean already! No bath, please!|もうきれいだよ！お風呂はいいよ！|나 벌써 깨끗해! 목욕 안 해도 돼!|¡Ya estoy limpio! ¡Nada de baños!|Mon poil est tout propre ! Pas de bain !
我身体好着呢，不用吃药～|I feel fine. No medicine needed.|元気だよ。お薬はいらないよ。|나 건강해. 약은 필요 없어.|Me encuentro bien. No necesito medicina.|Je vais bien. Pas besoin de médicament.
现在还不困呢！|I’m not sleepy yet!|まだ眠くないよ！|아직 안 졸려!|¡Todavía no tengo sueño!|Je n’ai pas encore sommeil !
我醒着呢～|I’m awake!|起きてるよ。|깨어 있어.|¡Ya desperté!|Je suis debout !
现在没力气追逗猫棒啦…|No energy to chase feathers right now…|今は羽根を追う元気がないな…|지금은 깃털을 쫓을 힘이 없어…|Ahora no tengo fuerzas para perseguir plumas…|Pas l’énergie de courir après les plumes…
唔…现在不想打滚…|Mmm… I don’t feel like rolling over…|ん…今はごろんしたくない…|으음… 지금은 구르기 싫어…|Mmm… ahora no quiero rodar…|Mmm… pas envie de rouler…
让我歇一会儿，待会儿再玩。|Let me rest. We can play later.|ひと休みしてから遊ぼう。|잠깐 쉬고 나중에 놀자.|Déjame descansar. Jugamos luego.|Je me repose. On jouera après.
现在没有便便要铲～|Nothing to scoop right now.|今はお掃除しなくて大丈夫。|지금은 치울 게 없어.|No hay nada que recoger.|Rien à ramasser pour le moment.
到午饭时间啦～主人快去吃饭，我也饿啦！|Lunch time! Let’s eat. I’m hungry too!|お昼だよ！一緒にごはん食べよう！|점심시간이야! 나도 배고파. 같이 먹자!|¡Hora de comer! ¡Yo también tengo hambre!|C’est l’heure du déjeuner ! J’ai faim aussi !
到晚饭时间啦～主人辛苦一天了，我们一起吃饭吧！|Dinner time! It’s been a long day. Let’s eat together.|夕ごはんだよ！お疲れさま。一緒に食べよう！|저녁 먹자! 오늘 고생했어. 같이 먹자!|¡A cenar! Ha sido un día largo. Comamos juntos.|À table ! Après cette longue journée, on dîne ensemble.
肚子咕咕叫了…主人，我们该吃饭啦～|My tummy’s rumbling… time for us to eat!|ぐうぐう…そろそろ一緒にごはんだね！|꼬르륵… 우리 밥 먹을 시간이야!|Me rugen las tripas… ¡comamos!|Mon ventre gargouille… à table !
渴啦～主人也喝口水吧，别光顾着忙～|I’m thirsty. Take a sip with me?|のど渇いた。一緒にお水飲もう？|목말라. 같이 물 한 모금 마실래?|Tengo sed. ¿Bebes un poco conmigo?|J’ai soif. On boit un peu ensemble ?
哈啊…好困…主人也休息一下吧～|Yaaawn… sleepy. How about a little break?|ふぁ…眠いな…ちょっと休憩しよう？|하암… 졸려. 같이 잠깐 쉴까?|Bostezo… qué sueño. ¿Descansamos?|Bâillement… j’ai sommeil. On fait une pause ?
已经这么晚啦…主人早点休息吧，我也困了…|It’s getting late… let’s get some sleep.|もう遅いね…一緒に寝ようか。|벌써 늦었네… 우리 좀 자자.|Ya es tarde… vamos a dormir.|Il se fait tard… allons dormir.
主人坐了好久啦，起来活动一下吧～|You’ve been sitting a while. Let’s stretch!|ずっと座ってたね。立って伸びをしよう！|오래 앉아 있었네. 일어나서 몸 좀 풀자!|Llevas mucho rato sin moverte. ¡Estirémonos!|Ça fait un moment que tu es assis. On s’étire ?
再陪你一会儿。|I’ll stay a little longer.|もう少しそばにいるよ。|조금만 더 곁에 있을게.|Me quedo un poco más.|Je reste encore un peu.
`);
// AI usage history, missing measurements and chart accessibility
QPetLocale.register(`
截至 {0}|Through {0}|{0}まで|{0}까지|Hasta {0}|Jusqu’au {0}
分时段查看输入与输出|Explore input and output by time|時間帯ごとの入力と出力を確認|시간대별 입력과 출력 보기|Ver entrada y salida por periodo|Consulter les entrées et sorties par période
1 次请求|1 request|1件のリクエスト|요청 1회|1 solicitud|1 requête
{0} 次请求|{0} requests|{0}件のリクエスト|요청 {0}회|{0} solicitudes|{0} requêtes
{0} Token|{0} tokens|{0}トークン|토큰 {0}개|{0} tokens|{0} jetons
1 Token|1 token|1トークン|토큰 1개|1 token|1 jeton
无请求|No requests|リクエストなし|요청 없음|Sin solicitudes|Aucune requête
未知模型|Unknown model|不明なモデル|알 수 없는 모델|Modelo desconocido|Modèle inconnu
按最近 {0} 小时统计。上下文按当前模型最近一次输入与当时配置上限计算。|Last {0} hours. Context compares this model’s latest input with its limit at the time.|直近{0}時間を集計。文脈使用率は、現在のモデルの最新入力をその時点の設定上限で割った値です。|최근 {0}시간 기준이에요. 문맥 사용률은 현재 모델의 마지막 입력을 당시 설정 한도와 비교해요.|Últimas {0} horas. El contexto compara la última entrada del modelo actual con el límite configurado en ese momento.|Sur les {0} dernières heures. Le contexte compare la dernière entrée du modèle actuel à la limite définie à ce moment-là.
仅统计服务返回的用量。≥ 表示部分请求缺少数据。|Only reported usage is counted. ≥ means some requests are missing data.|サービスが返した使用量のみを集計。≥ は一部のリクエストのデータが不足しています。|서비스가 보고한 사용량만 집계해요. ≥ 표시는 일부 요청의 데이터가 누락되었다는 뜻이에요.|Solo se suma el consumo comunicado. ≥ indica que faltan datos de algunas solicitudes.|Seuls les chiffres fournis sont comptés. ≥ indique que certaines requêtes ont des données manquantes.
缓存覆盖 {0} / {1} 次请求，命中部分已计入输入。|Requests with cache data — {0} of {1}. Cached tokens are included in input.|{1}件中{0}件にキャッシュ情報があります。ヒット分は入力に含まれます。|요청 {1}회 중 {0}회에 캐시 정보가 있어요. 캐시된 토큰은 입력에 포함돼요.|Solicitudes con datos de caché — {0} de {1}. Los tokens en caché ya cuentan como entrada.|Requêtes avec données de cache – {0} sur {1}. Les jetons en cache sont déjà inclus dans les entrées.
对话|Chat|会話|대화|Conversación|Conversation
部分统计未能写入本机。|Some usage data could not be saved on this device.|一部の統計を端末に保存できませんでした。|일부 통계를 기기에 저장하지 못했어요.|No se pudieron guardar algunos datos en el dispositivo.|Certaines statistiques n’ont pas pu être enregistrées sur cet appareil.
暂时无法读取本机统计。|Couldn’t read usage on this device.|端末の統計を読み込めません。|기기의 사용량을 불러오지 못했어요.|No se pudo leer el consumo local.|Impossible de lire les statistiques locales.
`);
// Connection and local storage diagnostics
QPetLocale.register(`
未启用|Off|無効|꺼짐|Desactivado|Désactivé
未填 BaseURL|Service URL missing|サービスURL未入力|서비스 주소 없음|Falta la URL|URL manquante
未填模型名|Model name missing|モデル名未入力|모델 이름 없음|Falta el modelo|Nom du modèle manquant
模型忙|Model busy|モデルが処理中|모델 사용 중|Modelo ocupado|Modèle occupé
请求间隔/额度|Rate limit|利用制限|요청 제한|Límite de solicitudes|Limite de requêtes
超时|Timed out|時間切れ|시간 초과|Tiempo agotado|Délai dépassé
请求错误|Request failed|リクエスト失敗|요청 실패|Error de solicitud|Échec de la requête
连接超时|The connection timed out.|接続がタイムアウトしました。|연결 시간이 초과됐어요.|Se agotó el tiempo de conexión.|Délai de connexion dépassé.
无法连接或回复格式不符|Could not connect or read the response.|接続できないか、応答の形式が一致しません。|연결할 수 없거나 응답 형식이 달라요.|No se pudo conectar o leer la respuesta.|Connexion impossible ou réponse illisible.
连接失败或回复格式不符|Connection failed or response format not recognized.|接続に失敗したか、応答形式が違います。|연결에 실패했거나 응답 형식이 잘못됐어요.|Falló la conexión o el formato de respuesta no es válido.|Échec de connexion ou format de réponse inconnu.
请检查服务地址|Check the service URL.|サービスURLを確認してください。|서비스 주소를 확인해 주세요.|Revisa la URL del servicio.|Vérifie l’URL du service.
请填写模型名|Enter a model name.|モデル名を入力してください。|모델 이름을 입력해 주세요.|Escribe el nombre del modelo.|Saisis le nom du modèle.
请先启用并填写模型|Enable AI and enter a model name first.|先にAIを有効にしてモデル名を入力してください。|먼저 AI를 켜고 모델 이름을 입력해 주세요.|Activa la IA e indica el modelo.|Active l’IA et indique le nom du modèle.
当前正在请求或已达次数限制，请稍后再试|A request is in progress or the rate limit has been reached. Try again later.|処理中または利用制限中です。しばらくしてから再試行してください。|요청 처리 중이거나 사용 한도에 도달했어요. 잠시 후 다시 시도해 주세요.|Hay una solicitud en curso o has alcanzado el límite. Inténtalo más tarde.|Requête en cours ou limite atteinte. Réessaie plus tard.
请启用模型或稍后重试|Enable AI or try again later.|AIを有効にするか、あとで再試行してください。|AI를 켜거나 나중에 다시 시도해 주세요.|Activa la IA o inténtalo más tarde.|Active l’IA ou réessaie plus tard.
请填写服务地址和模型名|Enter the service URL and model name.|サービスURLとモデル名を入力してください。|서비스 주소와 모델 이름을 입력해 주세요.|Escribe la URL del servicio y el modelo.|Indique l’URL du service et le nom du modèle.
服务地址已更改，请重新输入密钥或勾选清除密钥|The service URL changed. Enter a new key or select Clear key.|URLが変わりました。キーを再入力するか、削除を選んでください。|주소가 바뀌었어요. 키를 다시 입력하거나 삭제를 선택하세요.|Cambió la URL. Vuelve a introducir la clave o marca Borrar clave.|L’URL a changé. Saisis une nouvelle clé ou coche Effacer la clé.
更改服务地址时，请重新输入密钥或勾选清除密钥|When changing the URL, enter a new key or select Clear key.|URL変更時はキーを再入力するか、削除を選んでください。|주소를 바꾸려면 키를 다시 입력하거나 삭제를 선택하세요.|Al cambiar la URL, introduce la clave o marca Borrar clave.|Pour changer d’URL, saisis une clé ou coche Effacer la clé.
更改服务地址时请重填或清除密钥|Enter a new key or remove the old one before changing the URL.|URLを変える前にキーを再入力するか削除してください。|주소를 변경하려면 키를 다시 입력하거나 지워 주세요.|Introduce la clave o bórrala antes de cambiar la URL.|Saisis ou supprime la clé avant de changer l’URL.
模型配置过长|Model settings are too long.|モデル設定が長すぎます。|모델 설정이 너무 길어요.|La configuración es demasiado larga.|Paramètres du modèle trop longs.
请检查模型名|Check the model name.|モデル名を確認してください。|모델 이름을 확인해 주세요.|Revisa el nombre del modelo.|Vérifie le nom du modèle.
密钥格式不正确|Invalid API key format.|APIキーの形式が正しくありません。|API 키 형식이 잘못됐어요.|Formato de clave no válido.|Format de clé non valide.
无法保存模型配置|Couldn’t save model settings.|モデル設定を保存できません。|모델 설정을 저장할 수 없어요.|No se pudo guardar la configuración.|Impossible d’enregistrer les paramètres du modèle.
请使用不含参数和密码的 HTTPS 服务地址|Use an HTTPS URL without query parameters or passwords.|パラメーターとパスワードを含まないHTTPSのURLを使用してください。|매개변수나 비밀번호가 없는 HTTPS 주소를 입력해 주세요.|Usa una URL HTTPS sin parámetros ni contraseñas.|Utilise une URL HTTPS sans paramètres ni mot de passe.
模型配置未能安全保存|Couldn’t save model settings securely.|モデル設定を安全に保存できませんでした。|모델 설정을 안전하게 저장하지 못했어요.|No se pudo guardar la configuración de forma segura.|Impossible d’enregistrer les paramètres du modèle de façon sécurisée.
未连接|Disconnected|未接続|연결 안 됨|Sin conexión|Hors connexion
请稍后再试|Try again later.|あとで再試行してください。|잠시 후 다시 시도해 주세요.|Inténtalo más tarde.|Réessaie plus tard.
请求无效|Invalid request.|リクエストが無効です。|잘못된 요청이에요.|Solicitud no válida.|Requête non valide.
消息数量无效|Invalid message count.|メッセージ数が無効です。|메시지 수가 잘못됐어요.|Número de mensajes no válido.|Nombre de messages incorrect.
连接已取消|Connection cancelled.|接続をキャンセルしました。|연결을 취소했어요.|Conexión cancelada.|Connexion annulée.
设置已更改|Settings have changed.|設定が変更されました。|설정이 변경됐어요.|Se modificaron los ajustes.|Paramètres modifiés.
回复不可用|No usable reply.|有効な応答がありません。|사용 가능한 응답이 없어요.|No hay respuesta válida.|Aucune réponse exploitable.
回复已过期|The response arrived too late.|応答の期限が切れました。|응답이 너무 늦게 도착했어요.|La respuesta llegó demasiado tarde.|La réponse est arrivée trop tard.
连接中断|Connection interrupted.|接続が中断されました。|연결이 끊겼어요.|Conexión interrumpida.|Connexion interrompue.
回复不含可用动作|No available actions in the response.|応答に実行できる動作がありません。|응답에 실행할 동작이 없어요.|La respuesta no contiene acciones disponibles.|Aucune action utilisable dans la réponse.
暂时无法连接|Couldn’t connect right now.|現在は接続できません。|지금은 연결할 수 없어요.|No se puede conectar ahora.|Connexion impossible pour le moment.
不支持|Not supported|非対応|지원하지 않음|No compatible|Non pris en charge
读取失败|Couldn’t read the data.|読み込みに失敗しました。|불러오지 못했어요.|Error de lectura.|Échec de lecture.
请在配置页保存|Save from Settings.|設定画面で保存してください。|설정 화면에서 저장해 주세요.|Guarda desde Ajustes.|Enregistre depuis les réglages.
仅本次启动有效。|Only valid until the app closes.|アプリを閉じるまで有効です。|앱을 닫을 때까지만 유효해요.|Solo durante esta sesión.|Valide uniquement pour cette session.
服务无需验证时可留空。|Leave blank if authentication isn’t required.|認証不要のサービスでは空欄にできます。|인증이 필요 없는 서비스라면 비워 두세요.|Déjalo en blanco si no se requiere autenticación.|Laisse vide si le service n’exige pas d’authentification.
偏好还没有保存，请再试一次|Preferences weren’t saved. Try again.|設定が保存されませんでした。再試行してください。|환경설정을 저장하지 못했어요. 다시 시도해 주세요.|No se guardaron tus preferencias. Inténtalo de nuevo.|Préférences non enregistrées. Réessaie.
较高的强度可能增加等待时间和用量。模型明确不支持所选强度时，会改用服务默认设置。|More reasoning may increase latency and usage. Unsupported levels revert to the provider’s default.|強度を上げると、応答時間と使用量が増える場合があります。非対応の場合はサービス既定値を使います。|추론 강도를 높이면 대기 시간과 사용량이 늘 수 있어요. 모델이 지원하지 않으면 서비스 기본값을 사용해요.|Más razonamiento puede aumentar la espera y el consumo. Si el modelo no admite el nivel, se usará el valor predeterminado.|Un effort plus élevé peut augmenter l’attente et la consommation. Si ce niveau est refusé, le réglage par défaut du service s’applique.
此模型会按高强度处理。较高的强度可能增加等待时间和用量。模型明确不支持所选强度时，会改用服务默认设置。|This model uses high effort. It may take longer and use more tokens. Unsupported levels revert to the provider’s default.|このモデルは高強度で処理します。応答時間と使用量が増える場合があります。非対応の場合はサービス既定値を使います。|이 모델은 높은 추론 강도를 사용해요. 대기 시간과 사용량이 늘 수 있으며 미지원 시 기본값을 사용해요.|Este modelo usará un esfuerzo alto, que puede aumentar la espera y el consumo. Si no es compatible, se usará el valor predeterminado.|Ce modèle utilise un effort élevé. L’attente et la consommation peuvent augmenter. En cas de refus, le réglage par défaut s’applique.
请选择存档目录以外的位置|Choose a location outside the save folder.|セーブフォルダー以外の場所を選んでください。|저장 폴더 밖의 위치를 선택해 주세요.|Elige una ubicación fuera de la carpeta de guardado.|Choisis un emplacement hors du dossier de sauvegarde.
小窝没有保存成功，请检查设备解锁状态和可用空间。|Couldn’t save. Check that your device is unlocked and has free space.|保存できませんでした。端末のロックが解除され、空き容量があるか確認してください。|저장하지 못했어요. 기기 잠금을 해제하고 저장 공간을 확인해 주세요.|No se pudo guardar. Comprueba que el dispositivo esté desbloqueado y tenga espacio libre.|Échec de l’enregistrement. Vérifie que ton appareil est déverrouillé et dispose d’assez d’espace.
已保留原存档|Original save kept|元のデータを保持しました|기존 저장 데이터 보존|Partida original conservada|Sauvegarde originale conservée
小窝暂时无法读取。请先解锁设备或更新应用，原有数据不会被覆盖。|Can’t load your home. Unlock your device or update QPet. Your save won’t be overwritten.|おうちを読み込めません。端末のロックを解除するか、更新してください。元のデータは上書きしません。|보금자리를 불러오지 못했어요. 잠금을 풀거나 앱을 업데이트하세요. 기존 자료는 덮어쓰지 않아요.|No se pudo cargar el hogar. Desbloquea el dispositivo o actualiza QPet. Tu partida se conservará.|Impossible de charger le foyer. Déverrouille l’appareil ou mets QPet à jour. Ta sauvegarde est préservée.
已从上一次保存的进度恢复小窝。|Home restored from the previous save.|直前の保存データからおうちを復元しました。|이전 저장 내용에서 보금자리를 복구했어요.|Hogar restaurado desde la última partida.|Foyer restauré depuis la sauvegarde précédente.
没有安装更新，已保留原版本。|Update not installed. Your current version was kept.|更新はインストールされませんでした。現在のバージョンのままです。|업데이트를 설치하지 않았어요. 기존 버전을 유지해요.|Actualización no instalada. Conservas tu versión.|Mise à jour non installée. Version actuelle conservée.
往屏幕内拉，或轻点唤回伙伴|Pull inward or tap to bring your pet back.|画面内に引くかタップして呼び戻す|화면 안쪽으로 끌거나 눌러 친구를 불러요.|Arrastra hacia dentro o toca para llamar a tu mascota.|Tire vers l’intérieur ou touche pour rappeler ton compagnon.
朋友来玩|A friend’s visit|お友だちの訪問|친구 방문|Visita de un amigo|Visite d’un ami
我在旁边陪你呀。|I’ll stay right by you.|そばにいるよ。|곁에 있을게.|Estoy a tu lado.|Je reste à tes côtés.
`);
// Weather reports and each pet’s own send-off
QPetLocale.register(`
今天{0}～{1}℃|today {0} to {1}℃|今日は{0}～{1}℃|오늘 {0}~{1}℃|hoy de {0} a {1}℃|aujourd’hui de {0} à {1}℃
今天预报{0}|forecast for today — {0}|今日の予報は{0}|오늘 예보는 {0}|hoy se espera {0}|prévisions du jour – {0}
今天降雨概率{0}%|{0}% chance of rain today|今日の降水確率は{0}%|오늘 비 올 확률 {0}%|{0}% de lluvia hoy|{0} % de risque de pluie aujourd’hui
稍后降雨概率{0}%|{0}% chance of rain later|このあとの降水確率は{0}%|이후 비 올 확률 {0}%|{0}% de lluvia más tarde|{0} % de risque de pluie plus tard
最高温比昨天低{0}℃|a high {0}℃ lower than yesterday|最高気温は昨日より{0}℃低め|최고 기온이 어제보다 {0}℃ 낮아요|la máxima baja {0}℃ respecto a ayer|maximale en baisse de {0}℃ par rapport à hier
出门小心脚滑|Watch your step outside.|滑らないように気をつけてね。|밖에서 미끄러지지 않게 조심해.|Cuidado, fuera resbala.|Attention, ça glisse dehors.
出门记得带伞|Take an umbrella.|傘を忘れないでね。|우산 꼭 챙겨.|Lleva paraguas.|Pense à ton parapluie.
穿件厚外套|Grab a warm coat.|厚めの上着を着てね。|두꺼운 외투를 챙겨.|Ponte un abrigo grueso.|Prends un manteau bien chaud.
今天风大，注意防风|It’s windy. Bundle up.|風が強いよ。風よけの上着を着てね。|바람이 세니 잘 여미고 나가.|Hoy hace viento. Abrígate.|Ça souffle, couvre-toi bien.
记得穿暖一点|Dress warmly.|暖かくしてね。|따뜻하게 입어.|Abrígate bien.|Habille-toi chaudement.
出门注意防晒|Stay out of the harsh sun.|日差しに気をつけてね。|햇볕을 조심해.|Protégete del sol.|Protège-toi du soleil.
早晚温差大，带件外套|It’ll cool down. Take a jacket.|朝晩は冷えるよ。上着を持ってね。|아침저녁은 쌀쌀해. 겉옷을 챙겨.|La temperatura cambia mucho. Lleva una chaqueta.|La température varie beaucoup. Prends une veste.
一起晒晒太阳吧|Let’s bask in the sun.|一緒に日向ぼっこしよう。|같이 햇볕 쬐자.|Tomemos el sol.|On se chauffe au soleil ?
出门路上慢慢走|Take your time out there.|慌てずに行ってきてね。|천천히 다녀와.|Ve sin prisa.|Prends ton temps en chemin.
忙完记得休息|Take a break when you’re done.|終わったら休んでね。|끝나면 꼭 쉬어.|Descansa cuando termines.|Repose-toi après le travail.
呀，我等你～|I’ll wait for you.|待ってるね。|기다릴게.|Te espero.|Je t’attends.
。我就提一句。|Just saying.|ひとことだけね。|그냥 그렇다고.|Solo lo digo.|Je dis ça comme ça.
，我在窝里等你。|I’ll wait in my bed.|おうちで待ってる。|집에서 기다릴게.|Te espero en mi camita.|Je t’attends dans mon panier.
！回来陪我玩呀。|Play with me when you get back!|帰ったら遊んでね！|돌아오면 나랑 놀자!|¡Juega conmigo cuando vuelvas!|On joue à ton retour !
！嗷呜～|Awooo!|アオーン！|아우우!|¡Aúúú!|Aouuu !
！我等你回来。|I’ll wait for you to come home.|帰りを待ってるよ。|돌아올 때까지 기다릴게.|Te espero en casa.|Je t’attends à la maison.
呀，我帮你把座位捂热。|I’ll keep your seat warm.|席を暖めておくね。|네 자리를 데워 놓을게.|Te guardo el sitio calentito.|Je te garde ta place au chaud.
。窗边就交给我了。|I’m on window duty.|窓辺は任せて。|창가는 내게 맡겨.|Yo vigilo la ventana.|Je monte la garde à la fenêtre.
。要不要一起看一会儿窗外？|Want to look outside together?|一緒に窓の外を見ようか？|같이 창밖을 볼까?|¿Miramos por la ventana?|On regarde dehors ensemble ?
！听，窗外有动静。|Listen, there’s something outside!|聞いて、窓の外で音がする！|들어 봐, 창밖에서 소리가 나!|¡Oye, hay algo ahí fuera!|Écoute, il y a du bruit dehors !
呀，回来再一起跳两步！|We’ll dance when you get back!|帰ったらまた踊ろう！|돌아오면 또 춤추자!|¡Bailamos cuando vuelvas!|On danse à ton retour !
。我帮你守着家。|I’ll guard the house.|おうちを守ってるよ。|내가 집을 지킬게.|Yo cuido la casa.|Je garde la maison.
。我这里一直暖暖的。|It’s always warm beside me.|ここはいつもぽかぽか。|내 곁은 늘 따뜻해.|A mi lado siempre hace calorcito.|Il fait toujours chaud près de moi.
。我顺便看看窗外。|I’ll peek out the window.|ついでに窓の外も見ておくね。|나도 창밖을 좀 볼게.|Voy a mirar por la ventana.|Je vais jeter un œil dehors.
。路上小心哦。|Safe travels!|気をつけてね。|조심히 다녀와.|¡Buen camino!|Bonne route !
`);
})(typeof module==='object'&&module.exports?require('./locale'):globalThis.QPetLocale);
