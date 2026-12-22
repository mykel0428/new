--!strict
-- MUNDO: gumagawa ng barangay, mga tauhan, at ni Gaya gamit lang ang mga Part (walang kailangang asset).

local Lighting = game:GetService("Lighting")

local Mundo = {}

local rgb = Color3.fromRGB
local KULAY_GAYA = rgb(70, 215, 190)

local function part(parent: Instance, name: string, size: Vector3, cf: CFrame, color: Color3, material: Enum.Material?): Part
	local p = Instance.new("Part")
	p.Name = name
	p.Anchored = true
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = material or Enum.Material.SmoothPlastic
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = parent
	return p
end

local function bilog(p: BasePart)
	local mesh = Instance.new("SpecialMesh")
	mesh.MeshType = Enum.MeshType.Sphere
	mesh.Parent = p
end

local function karatula(parent: BasePart, text: string)
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Back -- nakaharap sa plaza (+Z)
	gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	gui.PixelsPerStud = 40
	gui.Parent = parent
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.Text = text
	label.TextScaled = true
	label.Font = Enum.Font.FredokaOne
	label.TextColor3 = Color3.new(1, 1, 1)
	label.Parent = gui
end

local function bahay(parent: Instance, x: number, z: number, kulay: Color3, bubong: Color3, text: string?)
	local m = Instance.new("Model")
	m.Name = text or "Bahay"
	part(m, "Pader", Vector3.new(16, 10, 12), CFrame.new(x, 5, z), kulay, Enum.Material.WoodPlanks)
	part(m, "Pinto", Vector3.new(3.5, 7, 0.4), CFrame.new(x, 3.5, z + 6.1), rgb(90, 60, 40), Enum.Material.Wood)
	for _, dx in { -5, 5 } do
		part(m, "Bintana", Vector3.new(3, 3, 0.4), CFrame.new(x + dx, 5.5, z + 6.1), rgb(255, 215, 130), Enum.Material.Neon)
	end
	for _, s in { -1, 1 } do
		local w = Instance.new("WedgePart")
		w.Name = "Bubong"
		w.Anchored = true
		w.Size = Vector3.new(18, 5, 7)
		w.CFrame = CFrame.new(x, 12.5, z + s * 3.5) * CFrame.Angles(0, if s == 1 then math.pi else 0, 0)
		w.Color = bubong
		w.Material = Enum.Material.Slate
		w.Parent = m
	end
	if text then
		karatula(part(m, "Karatula", Vector3.new(12, 1.8, 0.4), CFrame.new(x, 8.9, z + 6.3), rgb(60, 45, 40)), text)
	end
	m.Parent = parent
end

local function ilaw(parent: Instance, x: number, z: number)
	part(parent, "Poste", Vector3.new(0.6, 11, 0.6), CFrame.new(x, 5.5, z), rgb(60, 60, 70), Enum.Material.Metal)
	local b = part(parent, "Ilaw", Vector3.new(1.8, 1.8, 1.8), CFrame.new(x, 11.5, z), rgb(255, 220, 150), Enum.Material.Neon)
	b.Shape = Enum.PartType.Ball
	local l = Instance.new("PointLight")
	l.Range = 36
	l.Brightness = 1.6
	l.Color = b.Color
	l.Parent = b
end

local function puno(parent: Instance, x: number, z: number)
	part(parent, "Puno", Vector3.new(1.6, 9, 1.6), CFrame.new(x, 4.5, z), rgb(105, 75, 50), Enum.Material.Wood)
	bilog(part(parent, "Dahon", Vector3.new(10, 8, 10), CFrame.new(x, 11, z), rgb(70, 140, 75), Enum.Material.Grass))
end

function Mundo.gawinBarangay()
	Lighting.ClockTime = 18.1
	Lighting.Brightness = 2
	Lighting.Ambient = rgb(110, 100, 130)
	Lighting.OutdoorAmbient = rgb(130, 115, 150)

	local f = Instance.new("Folder")
	f.Name = "Barangay"
	part(f, "Lupa", Vector3.new(220, 4, 220), CFrame.new(0, -2, 0), rgb(95, 150, 85), Enum.Material.Grass)
	part(f, "Plaza", Vector3.new(80, 0.4, 76), CFrame.new(0, 0, 2), rgb(200, 185, 160), Enum.Material.Cobblestone)
	part(f, "Entablado", Vector3.new(60, 1, 16), CFrame.new(0, 0.5, -22), rgb(150, 105, 70), Enum.Material.WoodPlanks)

	bahay(f, -38, -52, rgb(60, 120, 215), rgb(150, 60, 50), "TINDAHAN NI ALING NENA")
	bahay(f, -16, -56, rgb(240, 225, 190), rgb(80, 90, 120), "BARANGAY HALL")
	bahay(f, 20, -52, rgb(235, 195, 90), rgb(60, 110, 80), "PAARALAN")

	for _, x in { -36, 36 } do
		for _, z in { -14, 12, 36 } do
			ilaw(f, x, z)
		end
	end
	for _, xz in { { -56, -30 }, { -60, 10 }, { 58, -28 }, { 56, 45 }, { -52, 50 }, { 20, 62 }, { -20, 66 } } do
		puno(f, xz[1], xz[2])
	end

	-- Lawa at ang pulang bangka ni Mang Berto
	part(f, "Lawa", Vector3.new(34, 0.3, 40), CFrame.new(66, 0.05, 8), rgb(60, 130, 180), Enum.Material.Glass)
	part(f, "Bangka", Vector3.new(5, 1.6, 14), CFrame.new(62, 1, 8), rgb(205, 45, 45), Enum.Material.Wood)
	part(f, "LoobNgBangka", Vector3.new(3.8, 0.2, 12.6), CFrame.new(62, 1.85, 8), rgb(130, 90, 60), Enum.Material.Wood)

	-- Ang basag na salamin
	part(f, "Kuwadro", Vector3.new(9, 13, 1), CFrame.new(0, 6.5, -35), rgb(190, 150, 60), Enum.Material.Metal)
	part(f, "Salamin", Vector3.new(7.4, 11.4, 0.3), CFrame.new(0, 6.5, -34.4), rgb(160, 235, 225), Enum.Material.Neon).Transparency = 0.25
	for i, a in { 25, -40, 70, -12 } do
		part(f, "Basag", Vector3.new(0.15, 6, 0.1), CFrame.new((i - 2.5) * 0.9, 6.5 + (i % 2), -34.2) * CFrame.Angles(0, 0, math.rad(a)), rgb(30, 50, 60))
	end

	-- Hindi nakikitang bakod para walang mahulog
	for _, b in { { 0, 110, 220, 2 }, { 0, -110, 220, 2 }, { 110, 0, 2, 220 }, { -110, 0, 2, 220 } } do
		part(f, "Bakod", Vector3.new(b[3], 60, b[4]), CFrame.new(b[1], 30, b[2]), rgb(255, 255, 255)).Transparency = 1
	end

	local spawn = Instance.new("SpawnLocation")
	spawn.Anchored = true
	spawn.Neutral = true
	spawn.Duration = 0
	spawn.Size = Vector3.new(14, 0.4, 8)
	spawn.CFrame = CFrame.new(0, 0.3, 24) -- nakaharap sa entablado (-Z)
	spawn.Color = rgb(70, 215, 190)
	spawn.TopSurface = Enum.SurfaceType.Smooth
	spawn.Parent = f

	f.Parent = workspace
end

local ITSURA: { [string]: any } = {
	nena = { balat = rgb(225, 175, 135), damit = rgb(230, 95, 130), ibaba = rgb(120, 70, 110), buhok = rgb(70, 50, 45) },
	berto = { balat = rgb(170, 115, 80), damit = rgb(245, 245, 235), ibaba = rgb(60, 85, 125), buhok = rgb(35, 30, 30) },
	lina = { balat = rgb(235, 190, 155), damit = rgb(120, 190, 140), ibaba = rgb(55, 60, 85), buhok = rgb(45, 30, 25) },
	ramon = { balat = rgb(195, 140, 100), damit = rgb(245, 225, 170), ibaba = rgb(50, 45, 50), buhok = rgb(150, 150, 155) },
}

-- Harap ng tauhan = -Z. Paa sa y = 0.
function Mundo.gawinTauhan(sino: string, pekengMukha: boolean): Model
	local t = ITSURA[sino]
	local m = Instance.new("Model")
	local itim = rgb(25, 20, 25)
	local function p(name: string, sx: number, sy: number, sz: number, x: number, y: number, z: number, color: Color3): Part
		return part(m, name, Vector3.new(sx, sy, sz), CFrame.new(x, y, z), color)
	end

	local ugat = p("Ugat", 2, 2, 1, 0, 3, 0, t.damit)
	for _, s in { -1, 1 } do
		p("Binti", 0.95, 2, 0.95, s * 0.5, 1, 0, t.ibaba)
		p("Braso", 0.9, 1.4, 0.95, s * 1.47, 3.3, 0, t.damit)
		p("Kamay", 0.85, 0.6, 0.9, s * 1.47, 2.3, 0, t.balat)
	end
	p("Ulo", 1.6, 1.6, 1.5, 0, 4.8, 0, t.balat)
	p("Buhok", 1.75, 0.45, 1.65, 0, 5.75, 0.03, t.buhok)
	p("BuhokLikod", 1.75, 1.2, 0.3, 0, 5.1, 0.75, t.buhok)

	if pekengMukha then
		p("Tuldok", 0.14, 0.14, 0.06, -0.36, 4.95, -0.77, itim)
		p("Tuldok", 0.14, 0.14, 0.06, 0.36, 4.95, -0.77, itim)
		p("Bibig", 0.7, 0.06, 0.06, 0, 4.5, -0.77, itim)
	else
		for _, s in { -1, 1 } do
			p("PutiNgMata", 0.36, 0.42, 0.06, s * 0.36, 4.95, -0.76, rgb(255, 255, 255))
			p("ItimNgMata", 0.18, 0.24, 0.06, s * 0.36, 4.93, -0.79, itim)
			p("Bibig", 0.1, 0.16, 0.06, s * 0.27, 4.46, -0.77, itim)
		end
		p("Bibig", 0.5, 0.08, 0.06, 0, 4.38, -0.77, itim)
	end

	if sino == "nena" then
		bilog(p("Pusod", 0.9, 0.9, 0.9, 0, 6.2, 0.3, t.buhok))
		p("Apron", 1.5, 1.7, 0.1, 0, 2.7, -0.55, rgb(255, 250, 235))
	elseif sino == "berto" then
		p("Salakot", 3, 0.25, 3, 0, 6, 0, rgb(215, 180, 110))
		p("Salakot", 1.9, 0.4, 1.9, 0, 6.3, 0, rgb(215, 180, 110))
		p("Salakot", 0.9, 0.4, 0.9, 0, 6.65, 0, rgb(200, 160, 95))
	elseif sino == "lina" then
		p("Mahabang Buhok", 1.75, 1.8, 0.35, 0, 4.2, 0.75, t.buhok)
		p("Payong", 0.15, 2.8, 0.15, 1.5, 1.7, -0.6, rgb(90, 60, 40))
		p("Payong", 0.45, 1.8, 0.45, 1.5, 1.6, -0.6, rgb(200, 60, 75))
	elseif sino == "ramon" then
		p("Bigote", 0.7, 0.14, 0.08, 0, 4.63, -0.78, t.buhok)
		p("Butones", 0.12, 1.6, 0.06, 0, 3, -0.52, rgb(170, 130, 70))
		p("Tsapa", 0.4, 0.4, 0.08, 0.6, 3.5, -0.52, rgb(250, 200, 60))
	end

	m.PrimaryPart = ugat
	ugat.PivotOffset = ugat.CFrame:Inverse() -- pivot sa paa
	return m
end

function Mundo.gawinGaya(): Model
	local m = Instance.new("Model")
	local itim = rgb(20, 50, 50)
	local katawan = part(m, "Ugat", Vector3.new(3.4, 2.6, 3), CFrame.new(0, 1.2, 0), KULAY_GAYA)
	bilog(katawan)
	bilog(part(m, "Sanga", Vector3.new(1.2, 1.3, 1.2), CFrame.new(-0.8, 2.3, 0), KULAY_GAYA))
	bilog(part(m, "Sanga", Vector3.new(0.9, 1, 0.9), CFrame.new(0.9, 2.2, 0.1), KULAY_GAYA))
	part(m, "Tuldok", Vector3.new(0.18, 0.18, 0.3), CFrame.new(-0.45, 1.6, -1.4), itim)
	part(m, "Tuldok", Vector3.new(0.18, 0.18, 0.3), CFrame.new(0.45, 1.6, -1.4), itim)
	part(m, "Bibig", Vector3.new(0.9, 0.08, 0.3), CFrame.new(0, 1.2, -1.45), itim)
	-- piraso ng salamin sa noo
	part(m, "Piraso", Vector3.new(0.45, 0.45, 0.2), CFrame.new(0, 2.15, -1.12) * CFrame.Angles(0, 0, math.rad(45)), rgb(225, 255, 250), Enum.Material.Neon)
	m.PrimaryPart = katawan
	katawan.PivotOffset = katawan.CFrame:Inverse()
	return m
end

function Mundo.kurap(m: Instance, balat: Color3?, sarado: boolean)
	for _, p in m:GetChildren() do
		if p:IsA("BasePart") then
			if p.Name == "PutiNgMata" then
				p.Color = if sarado and balat then balat else rgb(255, 255, 255)
			elseif p.Name == "ItimNgMata" then
				p.Transparency = if sarado then 1 else 0
			end
		end
	end
end

function Mundo.balat(sino: string): Color3
	return ITSURA[sino].balat
end

-- Pwesto ng ika-i sa n na tauhan sa entablado, nakaharap sa mga manlalaro.
function Mundo.pwesto(i: number, n: number): CFrame
	return CFrame.new((i - (n + 1) / 2) * 9, 1, -22) * CFrame.Angles(0, math.pi, 0)
end

return Mundo
