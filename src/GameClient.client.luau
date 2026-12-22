--!strict
-- GAMECLIENT: UI lang. Walang sagot na nakatago rito.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")

local player = Players.LocalPlayer
local balita = ReplicatedStorage:WaitForChild("Balita") :: RemoteEvent
local laktaw = ReplicatedStorage:WaitForChild("Laktaw") :: RemoteEvent

local MADILIM = Color3.fromRGB(28, 30, 48)
local MINT = Color3.fromRGB(70, 215, 190)
local BERDE = Color3.fromRGB(95, 225, 130)
local PULA = Color3.fromRGB(255, 110, 110)
local PUTI = Color3.new(1, 1, 1)

local gui = Instance.new("ScreenGui")
gui.Name = "SinoAngTotoo"
gui.ResetOnSpawn = false
gui.Parent = player:WaitForChild("PlayerGui")

local function panel(name: string, anchor: Vector2, pos: UDim2, size: UDim2, maxSize: Vector2): Frame
	local f = Instance.new("Frame")
	f.Name = name
	f.AnchorPoint = anchor
	f.Position = pos
	f.Size = size
	f.BackgroundColor3 = MADILIM
	f.BackgroundTransparency = 0.12
	f.BorderSizePixel = 0
	f.Visible = false
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, 14)
	c.Parent = f
	local lim = Instance.new("UISizeConstraint")
	lim.MaxSize = maxSize
	lim.Parent = f
	f.Parent = gui
	return f
end

local function teksto(parent: Instance, pos: UDim2, size: UDim2, maxText: number, color: Color3, bold: boolean): TextLabel
	local l = Instance.new("TextLabel")
	l.Position = pos
	l.Size = size
	l.BackgroundTransparency = 1
	l.TextColor3 = color
	l.Font = if bold then Enum.Font.FredokaOne else Enum.Font.GothamMedium
	l.TextScaled = true
	l.TextWrapped = true
	l.Text = ""
	local c = Instance.new("UITextSizeConstraint")
	c.MaxTextSize = maxText
	c.Parent = l
	l.Parent = parent
	return l
end

-- Itaas: kabanata, layunin, oras
local taas = panel("Layunin", Vector2.new(0.5, 0), UDim2.new(0.5, 0, 0, 8), UDim2.fromScale(0.62, 0.17), Vector2.new(720, 110))
local taasPamagat = teksto(taas, UDim2.fromScale(0.03, 0.06), UDim2.fromScale(0.77, 0.32), 24, MINT, true)
taasPamagat.TextXAlignment = Enum.TextXAlignment.Left
local taasLayunin = teksto(taas, UDim2.fromScale(0.03, 0.4), UDim2.fromScale(0.77, 0.54), 18, PUTI, false)
taasLayunin.TextXAlignment = Enum.TextXAlignment.Left
local taasOras = teksto(taas, UDim2.fromScale(0.82, 0.12), UDim2.fromScale(0.16, 0.76), 46, PUTI, true)

-- Ibaba: usapan at kuwento
local baba = panel("Usapan", Vector2.new(0.5, 1), UDim2.new(0.5, 0, 1, -16), UDim2.fromScale(0.62, 0.24), Vector2.new(760, 160))
local babaSino = teksto(baba, UDim2.fromScale(0.04, 0.07), UDim2.fromScale(0.65, 0.24), 24, MINT, true)
babaSino.TextXAlignment = Enum.TextXAlignment.Left
local babaLinya = teksto(baba, UDim2.fromScale(0.04, 0.33), UDim2.fromScale(0.92, 0.6), 22, PUTI, false)
babaLinya.TextXAlignment = Enum.TextXAlignment.Left
babaLinya.TextYAlignment = Enum.TextYAlignment.Top
local susunod = Instance.new("TextButton")
susunod.AnchorPoint = Vector2.new(1, 0)
susunod.Position = UDim2.fromScale(0.97, 0.07)
susunod.Size = UDim2.fromScale(0.24, 0.24)
susunod.BackgroundColor3 = MINT
susunod.TextColor3 = MADILIM
susunod.Font = Enum.Font.FredokaOne
susunod.TextScaled = true
susunod.Text = "Susunod"
susunod.Parent = baba
local sc = Instance.new("UICorner")
sc.Parent = susunod

-- Gitna: pamagat ng kabanata at resulta
local gitna = panel("Gitna", Vector2.new(0.5, 0.5), UDim2.fromScale(0.5, 0.38), UDim2.fromScale(0.56, 0.3), Vector2.new(620, 220))
local gitnaMalaki = teksto(gitna, UDim2.fromScale(0.05, 0.1), UDim2.fromScale(0.9, 0.4), 46, PUTI, true)
local gitnaMaliit = teksto(gitna, UDim2.fromScale(0.05, 0.54), UDim2.fromScale(0.9, 0.38), 22, PUTI, false)

local usapanId = 0
local gitnaId = 0
local tanda: Highlight? = nil

local function ipakitaUsapan(sino: string, linya: string, kuwento: boolean)
	usapanId += 1
	local ito = usapanId
	baba.Visible = true
	susunod.Visible = kuwento
	susunod.Text = "Susunod"
	babaSino.Text = sino
	babaLinya.Text = linya
	task.spawn(function()
		for i = 1, utf8.len(linya) or #linya do
			if usapanId ~= ito then
				return
			end
			babaLinya.MaxVisibleGraphemes = i
			task.wait(0.018)
		end
		babaLinya.MaxVisibleGraphemes = -1
		if not kuwento then
			task.wait(7)
			if usapanId == ito then
				baba.Visible = false
			end
		end
	end)
end

local function ipakitaGitna(malaki: string, maliit: string, color: Color3, segundo: number)
	gitnaId += 1
	local ito = gitnaId
	gitnaMalaki.Text = malaki
	gitnaMalaki.TextColor3 = color
	gitnaMaliit.Text = maliit
	gitna.Visible = true
	gitna.Position = UDim2.fromScale(0.5, 0.33)
	TweenService:Create(gitna, TweenInfo.new(0.35, Enum.EasingStyle.Back), { Position = UDim2.fromScale(0.5, 0.38) }):Play()
	task.delay(segundo, function()
		if gitnaId == ito then
			gitna.Visible = false
		end
	end)
end

local function alisinTanda()
	if tanda then
		tanda:Destroy()
		tanda = nil
	end
end

susunod.Activated:Connect(function()
	susunod.Text = "Hintay..."
	laktaw:FireServer()
end)

local tanggap: { [string]: (any) -> () } = {}

function tanggap.kabanata(d)
	taas.Visible = false
	baba.Visible = false
	alisinTanda()
	ipakitaGitna(d.pamagat, "", MINT, 2.4)
end

function tanggap.kuwento(d)
	ipakitaUsapan(d.sino, d.linya, true)
end

function tanggap.tapos_kuwento()
	usapanId += 1
	baba.Visible = false
end

function tanggap.usap(d)
	ipakitaUsapan(d.sino, d.linya, false)
end

function tanggap.oras(d)
	taas.Visible = true
	taasPamagat.Text = d.pamagat
	taasLayunin.Text = d.layunin
	taasOras.Text = tostring(d.natitira)
	taasOras.TextColor3 = if d.natitira <= 10 then PULA else PUTI
end

function tanggap.napili(d)
	alisinTanda()
	local folder = workspace:FindFirstChild("Tauhan")
	local m = folder and folder:FindFirstChild(tostring(d.bilang))
	if m then
		local h = Instance.new("Highlight")
		h.FillTransparency = 1
		h.OutlineColor = Color3.fromRGB(255, 215, 80)
		h.Adornee = m
		h.Parent = gui
		tanda = h
	end
	ipakitaGitna(`Itinuro mo si #{d.bilang}!`, "Hintayin ang ibang detective o ang pagtatapos ng oras.", Color3.fromRGB(255, 215, 80), 3)
end

function tanggap.resulta(d)
	taas.Visible = false
	usapanId += 1
	baba.Visible = false
	alisinTanda()
	if d.tama then
		ipakitaGitna(`TAMA! +{d.puntos}`, d.paliwanag, BERDE, 7)
	elseif d.pumili then
		ipakitaGitna(`MALI! Si #{d.sagot} dapat.`, d.paliwanag, PULA, 7)
	else
		ipakitaGitna(`UBOS NA ANG ORAS! Si #{d.sagot} dapat.`, d.paliwanag, PULA, 7)
	end
end

function tanggap.wakas(d)
	local ranggo = if d.tama == d.kabuuan
		then "MASTER DETECTIVE"
		elseif d.tama >= 3 then "Magaling na Detective"
		else "Baguhang Detective"
	ipakitaGitna(ranggo, `Tama: {d.tama} sa {d.kabuuan}. Magsisimula ulit ang laro, at mas mabilis na!`, if d.panalo then BERDE else PULA, 11)
end

balita.OnClientEvent:Connect(function(uri: string, d: any)
	local f = tanggap[uri]
	if f then
		f(d)
	end
end)
