# App Android e iOS (Capacitor)

A APlaca está preparada para ser instalada como app nativo em Android e iOS, usando
[Capacitor 9](https://capacitorjs.com/). A interface continua a ser a mesma de `mobile/`,
mas passa a ser empacotada dentro da aplicação (sem barra de browser e sem depender da
PWA instalada).

- **App ID:** `ao.aplaca.app`
- **Nome:** APlaca
- **Web assets:** `mobile/` (copiados para `android/` e `ios/` pelo `cap sync`)
- **API em modo nativo:** `https://aplaca.onrender.com` (definido em `mobile/native.js`)
- **Ícone e splash:** `assets/logo.png` (logótipo APlaca transparente, fundo azul-marinho `#0e1a2b`)

## Como o modo nativo funciona

- `mobile/native.js` deteta se está dentro do Capacitor/WebView nativo, define
  `window.APLACA_NATIVE = true`, `window.APLACA_API_BASE = 'https://aplaca.onrender.com'`
  e adiciona a classe `native-app` ao `<html>`.
- `home.js`, `entregar.js` e `produtos.js` usam `APLACA_API_BASE` para chamar `/api/...`
  com `credentials: 'include'` e o cabeçalho `X-APlaca-Client: native`.
- `capacitor.config.json` ativa `CapacitorHttp` e `CapacitorCookies` para os cookies de
  sessão funcionarem dentro do WebView nativo.
- O backend (`backend/server.mjs`) aceita os origins nativos
  (`https://localhost`, `capacitor://localhost`, `ionic://localhost`) com CORS +
  `Access-Control-Allow-Credentials` e emite o cookie de sessão com
  `SameSite=None; Secure` quando o pedido vem de um desses origins ou leva o cabeçalho
  `X-APlaca-Client: native` (o `CapacitorHttp` nativo não envia o header `Origin` do
  browser). No site normal o cookie mantém `SameSite=Lax`.
- Em modo nativo o service worker e o banner de instalação PWA não são carregados.
- Os links usam ficheiros explícitos (`/entregar.html`, `/produtos.html`) porque no
  WebView nativo não existe o rewrite do servidor Node.

> **Importante:** as alterações de CORS/cookies em `backend/server.mjs` têm de estar
> publicadas no Render (`https://aplaca.onrender.com`) para o login e a sessão
> funcionarem no app nativo.

## Download e instalação pelo site

O site mostra no telemóvel Android um banner **“Instala a app APlaca no teu telemóvel”**
com o botão **Instalar**. Ao clicar, o browser descarrega o APK nativo a partir de
`/download/android`, que redireciona para o asset `APlaca.apk` da release mais recente:

`https://github.com/kaka8Rq5Lp/aplaca/releases/latest/download/APlaca.apk`

O APK é servido pelo GitHub com `Content-Type: application/vnd.android.package-archive`, pelo
que o Android abre a instalação depois de tocares na notificação de descarga. O service
worker (`mobile/sw.js`) não interceta `/download/*`.

## Publicação automática do APK (push para `main`)

O workflow `.github/workflows/android.yml` é responsável por gerar e publicar o APK. Em
cada push para `main` (ou `workflow_dispatch` em `main`):

1. Calcula a versão a partir do número da execução: `versionName = 1.2.<run_number>` e
   `versionCode = 1000 + run_number` (cada publicação tem sempre um `versionCode` maior do
   que a anterior).
2. Corre `npx cap sync android` (copia o conteúdo atual de `mobile/` para o projeto
   Android), descodifica a keystore dos secrets e compila `assembleDebug` com
   `-PaplacaVersionCode` e `-PaplacaVersionName` (também aceites em builds locais; por
   omissão: `versionCode 4`, `versionName 1.2.0`).
3. Verifica com `aapt2` que o APK tem o package `ao.aplaca.app` e a versão esperada, e com
   `apksigner` que o certificado de assinatura é o certificado fixo da APlaca
   (`SHA-256 cf4ac0cc08703afef562de5a1573183dcb64b7c201cbf6c28364d814fdf3e02e`). Se o
   certificado não coincidir, o workflow falha e não publica nada.
4. Publica no GitHub a release `v1.2.<run_number>` (marcada como *latest*) com os assets
   `APlaca.apk` e `version.json` (`{ versionCode, versionName, apkUrl, publishedAt }`).
   Execuções em pull requests só geram o artefacto, sem publicar release nem exigir a
   keystore.

O site (`/download/android`) e o aviso dentro da app passam a usar automaticamente essa
release mais recente. Não é preciso editar versões nem criar releases à mão. Em iOS o
banner mantém as instruções de “Adicionar ao ecrã principal”, porque a Apple não permite
instalar apps nativas a partir do browser.

## Aviso de atualização dentro da app (Android)

A partir da versão `1.1.1` (versionCode `3`), a app Android verifica se existe uma versão
mais recente ao arrancar, ao voltar ao primeiro plano e a cada 5 minutos enquanto está
aberta:

1. Lê a versão instalada com o plugin `@capacitor/app` (`App.getInfo()` → `version` e `build`).
2. Pede `GET https://aplaca.onrender.com/api/app/version`. O backend lê
   `https://github.com/kaka8Rq5Lp/aplaca/releases/latest/download/version.json`, com cache
   de 60 segundos; se o GitHub não responder, usa a última versão lida em cache ou o
   fallback `{ "versionCode": 3, "versionName": "1.1.1" }` (nova tentativa após 30 s). A
   resposta é `{ "android": { "versionCode": ..., "versionName": "...", "downloadUrl": "..." } }`.
3. Se `versionCode` for maior que o build instalado, mostra o banner
   **“Nova versão da APlaca disponível (vX.Y.Z)”** com o botão **Atualizar**.
4. O botão abre `/download/android` no browser do sistema, que descarrega o APK da release
   mais recente e mostra a notificação de descarga. Ao instalar, o Android substitui a app
   existente (mesmo `applicationId` e mesma assinatura) sem desinstalar e mantém os dados da
   app. O aviso pode ser fechado; essa versão fica dispensada até sair outra (guardado em
   `localStorage` na chave `aplaca-update-dismissed`).

O código do aviso está em `mobile/native.js` (classe CSS `.update-banner` em
`mobile/styles.css`). Como o `versionCode` e o `version.json` são gerados no mesmo workflow,
qualquer novo push para `main` que altere a app gera automaticamente uma versão superior,
uma nova release e o respetivo aviso na app instalada.

O backend no Render tem de estar atualizado para ler o `version.json`. Versões anteriores à
`1.1.1` (1.0.0 e 1.1.0) não têm este verificador, por isso não conseguem avisar-se
sozinhas: quem as tiver tem de instalar a `1.1.1` ou mais recente uma vez. A partir daí as
atualizações seguintes são instaladas por cima, sem desinstalar.

### Assinatura estável do APK

O APK de CI é assinado com uma keystore fixa guardada nos secrets do repositório GitHub
(`APLACA_ANDROID_KEYSTORE_BASE64`, `APLACA_ANDROID_KEYSTORE_PASSWORD`,
`APLACA_ANDROID_KEY_ALIAS`, `APLACA_ANDROID_KEY_PASSWORD`) e exposta ao Gradle pelas
variáveis `APLACA_ANDROID_KEYSTORE`, `APLACA_ANDROID_KEYSTORE_PASSWORD`,
`APLACA_ANDROID_KEY_ALIAS` e `APLACA_ANDROID_KEY_PASSWORD`. Em pushes e `workflow_dispatch`
para `main` o workflow exige estes secrets e falha se faltarem ou se o certificado do APK
não for o certificado fixo esperado; em pull requests sem secrets o build usa a assinatura
debug normal do Gradle (apenas artefacto, sem release). É esta assinatura fixa que permite
instalar uma versão nova por cima da anterior; se a keystore for perdida, os utilizadores
têm de desinstalar a app antes de instalar o APK seguinte.

> Nota: os APKs `1.0.0` e `1.1.0` foram assinados com keystores debug temporárias de cada
> execução de CI. Quem os tiver deve desinstalar a app antes de instalar o `1.1.1`.

## Áreas seguras e barra de estado

- As três páginas HTML usam `viewport-fit=cover`, e o CSS nativo em `mobile/styles.css`
  usa `env(safe-area-inset-top/bottom)` para afastar o conteúdo do notch, da barra de
  estado e da barra de gestos.
- O `capacitor.config.json` configura o plugin `SystemBars` (incluído no Capacitor 9):
  `style: DARK` (ícones claros sobre fundo escuro), `insetsHandling: native` e
  `initialViewportFitValueHint: cover`.
- Em Android com WebView 140+ e em iOS a página é desenhada edge-to-edge e as margens
  vêm de `env(safe-area-inset-*)`. Em WebViews antigas o Capacitor aplica padding
  nativo e o `windowBackground` escuro definido em
  `android/app/src/main/res/values/colors.xml` mantém os ícones claros visíveis.
- Uma faixa fixa escura (`html.native-app::before`) cobre o topo na área da barra de
  estado. Em Android, quando o conteúdo chega ao fundo do ecrã, `mobile/native.js`
  muda os ícones da barra de navegação para escuros
  (`SystemBars.setStyle({ style: 'LIGHT', bar: 'NavigationBar' })`).
- O lightbox e o modal de produto também respeitam as áreas seguras.

## Estrutura adicionada

- `capacitor.config.json` — configuração do Capacitor
- `mobile/native.js` — deteção de ambiente nativo, API base, ajuste da barra de navegação
  Android e aviso de atualização da app
- `android/` — projeto Android (Gradle 9.8.2, AGP 9.4.1, compileSdk/targetSdk 37, minSdk 26)
- `ios/` — projeto iOS (Swift Package Manager, iOS 16+)
- `assets/` — imagens fonte para gerar ícones e splash screens
- `.github/workflows/android.yml` — build, verificação de assinatura/versão e publicação do APK Android em CI
- `.github/workflows/ios.yml` — build do app para Simulador iOS em CI

## Depois de alterar `mobile/`

Sempre que mudares HTML/CSS/JS em `mobile/`, sincroniza os projetos nativos:

```powershell
npx cap sync android
```

Para iOS (macOS):

```bash
npx cap sync ios
```

Em Windows o `npx cap sync ios` falha ao criar a symlink
`ios/App/CapApp-SPM/symlinks/capacitor-ios` (é necessária permissão de symlink). Esse
passo é feito no macOS ou no workflow de CI. O `Package.swift` e o scheme `App` já
estão no repositório.

## Android

Requisitos locais:

- JDK 21
- Android SDK com a plataforma 37 (Android Studio ou `sdkmanager`)

```powershell
npx cap sync android
npx cap open android
```

Ou por linha de comandos:

```powershell
cd android
.\gradlew assembleDebug
```

O APK fica em `android/app/build/outputs/apk/debug/app-debug.apk`.

Para publicar na Play Store é preciso gerar um build de release assinado (keystore
própria). O build de release (`assembleRelease` / `bundleRelease`) não está assinado
por omissão e deve ser configurado no Android Studio ou com um keystore guardado fora
do repositório.

## iOS

Requisitos:

- macOS com Xcode
- Conta Apple Developer para instalar em iPhone real ou publicar na App Store

```bash
npx cap sync ios
npx cap open ios
```

No Xcode, escolher o target **App**, configurar a equipa de assinatura (*Signing &
Capabilities*) e o bundle ID `ao.aplaca.app`. O `Info.plist` já inclui descrições de
uso da câmara e da fototeca e `ITSAppUsesNonExemptEncryption = false`.

O scheme partilhado `App` está em
`ios/App/App.xcodeproj/xcshareddata/xcschemes/App.xcscheme` para permitir builds por
`xcodebuild` em CI.

## CI (GitHub Actions)

Os workflows em `.github/workflows/` correm em pushes para `main`, pull requests e
manualmente (`workflow_dispatch`):

- **Build Android APK** (`android.yml`): instala Node 24, JDK 21 e Android SDK, corre
  `npm ci`, `npx cap sync android` e `./gradlew assembleDebug` com a versão calculada para
  a execução. Verifica a versão e o certificado do APK e, em push ou `workflow_dispatch`
  para `main`, publica a release `v1.2.<run_number>` com `APlaca.apk` e `version.json`
  (marcada como latest). O artefacto `aplaca-android-debug-apk` fica disponível na página
  da execução; em pull requests só é feito o build e o upload do artefacto.
- **Build iOS Simulator App** (`ios.yml`): em `macos-latest`, corre `npm ci`,
  `npx cap sync ios` e `xcodebuild` sem assinatura para o Simulador iOS. O artefacto
  `aplaca-ios-simulator-app` é o `App.app` para simulador.

O APK de release para a Play Store e o IPA/TestFlight para iPhone exigem assinatura
própria (keystore Android e certificado/perfil Apple + conta Apple Developer).

## Ícones e splash screens

As imagens finais (Android e iOS) são geradas a partir de `assets/logo.png` em modo
*Easy Mode* do `@capacitor/assets`: o logótipo transparente é composto sobre o fundo azul-marinho
da marca (`#0e1a2b`), incluindo os ícones adaptativos Android (foreground + background
`#0e1a2b`) e o splash screen. Para regenerar após alterar o logótipo:

```powershell
npx capacitor-assets generate --android --iconBackgroundColor "#0e1a2b" --iconBackgroundColorDark "#0e1a2b" --splashBackgroundColor "#0e1a2b" --splashBackgroundColorDark "#0e1a2b" --logoSplashScale 0.45
npx capacitor-assets generate --ios --iconBackgroundColor "#0e1a2b" --iconBackgroundColorDark "#0e1a2b" --splashBackgroundColor "#0e1a2b" --splashBackgroundColorDark "#0e1a2b" --logoSplashScale 0.29
```

Os ícones legacy `mipmap-*/ic_launcher.png` e `ic_launcher_round.png` devem ser
recompostos sobre o mesmo fundo `#0e1a2b` (o gerador em Easy Mode deixa esses PNGs com
fundo transparente).

Em Android 12+ o splash de arranque usa `Theme.SplashScreen` com
`windowSplashScreenBackground = @color/aplaca_window_background` e
`windowSplashScreenAnimatedIcon = @mipmap/ic_launcher`
(`android/app/src/main/res/values/styles.xml`). Os PNGs em `drawable-*/splash.png`
servem de fallback para o splash clássico (API < 31 ou se o plugin usar o caminho
legado).

## Notas

- A app nativa usa os ficheiros incluídos no binário. Alterações futuras em `mobile/`
  exigem um novo build/instalação (não há carregamento remoto de `server.url`); num push
  para `main` o CI gera e publica automaticamente uma nova versão do APK.
- O site público e a PWA continuam a funcionar como antes em
  `https://aplaca.onrender.com`.
- `mobile/app.js` não é usado por nenhuma página (código legado servido pelo backend).
