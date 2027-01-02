# Paano i-install si Finn sa laptop (Windows 11)

Hindi pa ito nasubukan sa laptop. Kung may pulang error, i-copy at i-send kay Claude.

Kailangan: naka-install na ang Ollama at ang dalawang model:
`aisingapore/Gemma-SEA-LION-v4-4B-VL` (usapan) at `qwen3.5:4b` (tools, files, coding). Maglaan ng ilang GB na libreng space.

1. Buksan ang PowerShell at i-install ang tatlong kailangan:

```powershell
winget install --id Git.Git -e
winget install --id astral-sh.uv -e
winget install --id OpenJS.NodeJS.LTS -e
```

2. Isara ang PowerShell at buksan ulit. Kunin si Finn:

```powershell
cd $HOME
git clone --depth 1 -b claude/gracious-cray-ngaai4 https://github.com/mykel0428/new.git finn
cd finn\app
uv sync --extra desktop --extra voice --extra ultron-desktop --extra browser
cd frontend
npx -y npm@11.19.0 install
cd ..
```

3. Ilagay ang mukha ni Finn. I-download ang `finn.png` na ibinigay ni Claude sa Downloads, tapos:

```powershell
copy $HOME\Downloads\finn.png frontend\public\finn\finn.png
```

Hindi ito kasama sa GitHub dahil public ang repo.

4. Paandarin:

```powershell
& ".\Start Finn.cmd"
```

Sa unang tanong, piliin ang **1) Local only**. Sa model, piliin ang SEA-LION.

5. Subukan: sabihin o i-type ang "Hey Finn, kumusta?"

## Dapat malaman

- Ang pag-iisip ni Finn ay nasa laptop. Ang **boses** niya ay galing sa Microsoft Edge
  TTS: kailangan ng internet at ipinapadala doon ang text na sasabihin niya.
- Dalawa ang model sa laptop. Kapag lumipat si Finn mula usapan papuntang utos, puwedeng
  maghintay ka nang ilang segundo habang nilo-load ang isa.
- Ang Pilot mode ay maaaring mangailangan ng cloud AI key.
- Hindi sine-save ang usapan. Nawawala ito kapag isinara si Finn. Naiiwan lang ang
  ipinatandaan mo, ang mga reminder, at ang talaan ng mga utos na ginawa niya.
- Huwag ilagay ang API key sa GitHub. Sa laptop lang ito itinatago, sa
  `.openjarvis\cloud-keys.env` sa loob ng user folder.

## Opsyonal: model para sa 18+ na button

Kung wala ito, SEA-LION ang sasagot at puwedeng tumanggi. Mga 3.3 GB ang download:

```powershell
ollama pull huihui_ai/qwen3.5-abliterated:4B
```

Gawa ito ng ibang tao, hindi ng gumawa ng Qwen. Gagamitin lang ito ni Finn kapag naka-on ang 18+. Para tanggalin: `ollama rm huihui_ai/qwen3.5-abliterated:4B`.
