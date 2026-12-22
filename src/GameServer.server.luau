--!strict
-- GAMESERVER: takbo ng laro. Lahat ng sagot at puntos ay dito lang sinusuri.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

Players.CharacterAutoLoads = false

local Kuwento = require(ServerScriptService:WaitForChild("Kuwento")) :: any
local Palaisipan = require(ServerScriptService:WaitForChild("Palaisipan")) :: any
local Mundo = require(ServerScriptService:WaitForChild("Mundo")) :: any

local SEGUNDO_BAWAT_LINYA = 6
local TAMA_PARA_MANALO = 3

local balita = Instance.new("RemoteEvent") -- server -> client
balita.Name = "Balita"
balita.Parent = ReplicatedStorage
local laktaw = Instance.new("RemoteEvent") -- client -> server
laktaw.Name = "Laktaw"
laktaw.Parent = ReplicatedStorage

Mundo.gawinBarangay()

local entablado = Instance.new("Folder")
entablado.Name = "Tauhan"
entablado.Parent = workspace

type Pili = { bilang: number, natitira: number }
local pili: { [Player]: Pili } = {}
local tamang: { [Player]: number } = {}
local gustongLumaktaw: { [Player]: boolean } = {}
local bukas = false -- puwede bang pumili ngayon?
local natitira = 0
local ikot = 0 -- nagbabago tuwing may bagong eksena, para tumigil ang lumang kurap

local function idagdagPuntos(player: Player, n: number)
	local stats = player:FindFirstChild("leaderstats")
	local puntos = stats and stats:FindFirstChild("Puntos")
	if puntos and puntos:IsA("IntValue") then
		puntos.Value += n
	end
end

local function pumasok(player: Player)
	if player:FindFirstChild("leaderstats") then
		return
	end
	local stats = Instance.new("Folder")
	stats.Name = "leaderstats"
	local puntos = Instance.new("IntValue")
	puntos.Name = "Puntos"
	puntos.Parent = stats
	stats.Parent = player
	player:LoadCharacterAsync()
end

Players.PlayerAdded:Connect(pumasok)
for _, player in Players:GetPlayers() do
	task.spawn(pumasok, player)
end
Players.CharacterAutoLoads = true -- para sa respawn

Players.PlayerRemoving:Connect(function(player)
	pili[player] = nil
	tamang[player] = nil
	gustongLumaktaw[player] = nil
end)

laktaw.OnServerEvent:Connect(function(player)
	gustongLumaktaw[player] = true
end)

local function lahatAy(t: { [Player]: any }): boolean
	local mga = Players:GetPlayers()
	for _, p in mga do
		if not t[p] then
			return false
		end
	end
	return #mga > 0
end

local function ipakitaAngKuwento(linya: { { string } })
	for i, l in linya do
		table.clear(gustongLumaktaw)
		balita:FireAllClients("kuwento", { sino = l[1], linya = l[2], bilang = i, kabuuan = #linya })
		local tapos = os.clock() + SEGUNDO_BAWAT_LINYA
		while os.clock() < tapos and not lahatAy(gustongLumaktaw) do
			task.wait(0.1)
		end
	end
	balita:FireAllClients("tapos_kuwento")
end

local function linisin()
	ikot += 1
	entablado:ClearAllChildren()
end

local function lagyanNgNumero(m: Model, text: string)
	local gui = Instance.new("BillboardGui")
	gui.Name = "Numero"
	gui.Size = UDim2.fromScale(5, 1.4)
	gui.StudsOffsetWorldSpace = Vector3.new(0, 4.9, 0)
	gui.Adornee = m.PrimaryPart :: BasePart
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.Text = text
	label.TextScaled = true
	label.Font = Enum.Font.FredokaOne
	label.TextColor3 = Color3.new(1, 1, 1)
	label.TextStrokeTransparency = 0.2
	label.Parent = gui
	gui.Parent = m
end

local function gawinPrompt(m: Model, aksyon: string, key: Enum.KeyCode, pad: Enum.KeyCode, hold: number, y: number): ProximityPrompt
	local pr = Instance.new("ProximityPrompt")
	pr.ActionText = aksyon
	pr.KeyboardKeyCode = key
	pr.GamepadKeyCode = pad
	pr.HoldDuration = hold
	pr.MaxActivationDistance = 9
	pr.RequiresLineOfSight = false
	pr.UIOffset = Vector2.new(0, y)
	pr.Parent = m.PrimaryPart
	return pr
end

local function ilagaySaEntablado(pagsubok: any)
	linisin()
	local ito = ikot
	local n = #pagsubok.kalahok
	for i, k in pagsubok.kalahok do
		local pangalan = Kuwento.Tauhan[k.sino].pangalan
		local m: Model = Mundo.gawinTauhan(k.sino, k.pekengMukha)
		m.Name = tostring(i)
		m:PivotTo(Mundo.pwesto(i, n))
		lagyanNgNumero(m, `#{i}`)

		gawinPrompt(m, "Kausapin", Enum.KeyCode.E, Enum.KeyCode.ButtonX, 0, 40).Triggered:Connect(function(player)
			balita:FireClient(player, "usap", { sino = `{pangalan} #{i}`, linya = k.linya })
		end)
		gawinPrompt(m, "Ituro!", Enum.KeyCode.F, Enum.KeyCode.ButtonY, 0.8, -40).Triggered:Connect(function(player)
			if bukas and ikot == ito and not pili[player] then
				pili[player] = { bilang = i, natitira = natitira }
				balita:FireClient(player, "napili", { bilang = i })
			end
		end)
		m.Parent = entablado

		if k.kumukurap then
			task.spawn(function()
				local balat = Mundo.balat(k.sino)
				while true do
					task.wait(2 + math.random() * 2.5)
					if ikot ~= ito or not m.Parent then
						return
					end
					Mundo.kurap(m, balat, true)
					task.wait(0.22)
					Mundo.kurap(m, balat, false)
				end
			end)
		end
	end
end

local function ibunyag(pagsubok: any)
	ikot += 1 -- itigil ang kurap at mga prompt
	for i, k in pagsubok.kalahok do
		local luma = entablado:FindFirstChild(tostring(i)) :: Model
		local m = luma
		if k.gaya then
			local cf = luma:GetPivot()
			luma:Destroy()
			m = Mundo.gawinGaya()
			m.Name = tostring(i)
			m:PivotTo(cf)
			m.Parent = entablado
			local usok = Instance.new("ParticleEmitter")
			usok.Color = ColorSequence.new(Color3.fromRGB(150, 255, 235))
			usok.Speed = NumberRange.new(4, 9)
			usok.Lifetime = NumberRange.new(0.5, 1)
			usok.SpreadAngle = Vector2.new(180, 180)
			usok.Rate = 0
			usok.Parent = m.PrimaryPart
			task.delay(0.1, function()
				usok:Emit(35)
			end)
		else
			for _, d in m:GetDescendants() do
				if d:IsA("ProximityPrompt") then
					d.Enabled = false
				end
			end
		end
		if k.tama then
			local h = Instance.new("Highlight")
			h.FillTransparency = 0.7
			h.FillColor = Color3.fromRGB(90, 255, 130)
			h.OutlineColor = h.FillColor
			h.Parent = m
		end
	end
end

local function laruin(kabanata: any, bilis: number)
	linisin()
	balita:FireAllClients("kabanata", { pamagat = kabanata.pamagat })
	task.wait(2.5)
	ipakitaAngKuwento(kabanata.kuwento)

	local pagsubok = Palaisipan.gawin(kabanata.id, Kuwento.Tauhan)
	table.clear(pili)
	ilagaySaEntablado(pagsubok)
	bukas = true

	local simula = os.clock()
	local oras = math.floor(kabanata.oras * bilis)
	local huling = -1
	repeat
		natitira = math.max(0, math.ceil(oras - (os.clock() - simula)))
		if natitira ~= huling then -- bawat segundo, para makahabol ang bagong pasok
			huling = natitira
			balita:FireAllClients("oras", {
				pamagat = kabanata.pamagat,
				layunin = kabanata.layunin,
				natitira = natitira,
			})
		end
		task.wait(0.1)
	until natitira <= 0 or lahatAy(pili) or #Players:GetPlayers() == 0
	bukas = false

	ibunyag(pagsubok)
	for _, player in Players:GetPlayers() do
		local p = pili[player]
		local tama = p ~= nil and p.bilang == pagsubok.sagot
		local puntos = 0
		if tama then
			puntos = 100 + p.natitira
			tamang[player] = (tamang[player] or 0) + 1
			idagdagPuntos(player, puntos)
		end
		balita:FireClient(player, "resulta", {
			tama = tama,
			pumili = p ~= nil,
			sagot = pagsubok.sagot,
			puntos = puntos,
			paliwanag = pagsubok.paliwanag or kabanata.paliwanag,
		})
	end
	task.wait(8)
end

local function wakas()
	linisin()
	local pinakamarami = 0
	for _, n in tamang do
		pinakamarami = math.max(pinakamarami, n)
	end
	local panalo = pinakamarami >= TAMA_PARA_MANALO
	local mga = { "nena", "berto", "lina", "ramon" }
	for i, sino in mga do
		local m: Model = Mundo.gawinTauhan(sino, not panalo) -- masamang wakas: peke silang lahat!
		m:PivotTo(Mundo.pwesto(if i <= 2 then i else i + 1, 5))
		m.Parent = entablado
	end
	local g: Model = Mundo.gawinGaya()
	g:PivotTo(Mundo.pwesto(3, 5))
	g.Parent = entablado

	ipakitaAngKuwento(if panalo then Kuwento.WakasMaganda else Kuwento.WakasMasama)
	for _, player in Players:GetPlayers() do
		balita:FireClient(player, "wakas", {
			panalo = panalo,
			tama = tamang[player] or 0,
			kabuuan = #Kuwento.Kabanata,
		})
	end
	task.wait(12)
end

local gabi = 0
while true do
	while #Players:GetPlayers() == 0 do
		gabi = 0
		task.wait(0.5)
	end
	gabi += 1
	table.clear(tamang)
	linisin()
	local g: Model = Mundo.gawinGaya()
	g:PivotTo(Mundo.pwesto(1, 1))
	g.Parent = entablado
	balita:FireAllClients("kabanata", { pamagat = if gabi == 1 then Kuwento.Pamagat else `Gabi {gabi}: Mas mabilis na!` })
	task.wait(4)
	ipakitaAngKuwento(Kuwento.Simula)

	local bilis = math.max(0.5, 1 - 0.15 * (gabi - 1)) -- umiikli ang oras bawat ulit
	for _, kabanata in Kuwento.Kabanata do
		if #Players:GetPlayers() == 0 then
			break
		end
		laruin(kabanata, bilis)
	end
	if #Players:GetPlayers() > 0 then
		wakas()
	end
end
