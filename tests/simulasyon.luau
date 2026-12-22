-- Buong laro na may pekeng oras at players. Patakbuhin: lune run tests/simulasyon
-- Totoong Roblox classes (mula sa Lune) ang tumatanggap ng bawat property, kaya nahuhuli ang maling pangalan o uri.
local roblox = require("@lune/roblox")
local fs = require("@lune/fs")
local luau = require("@lune/luau")
local serde = require("@lune/serde")

local place = roblox.deserializePlace(fs.readFile("SinoAngTotoo.rbxlx"))

-- ===== Pekeng oras =====
local ngayon = 0
local pila = {}
local function resume(co, ...)
	local ok, err = coroutine.resume(co, ...)
	if not ok then error(debug.traceback(co, tostring(err)), 0) end
end
local ftask = {}
function ftask.wait(n)
	table.insert(pila, { t = ngayon + math.max(n or 0, 0.016), co = coroutine.running() })
	return coroutine.yield()
end
function ftask.spawn(f, ...) resume(coroutine.create(f), ...) end
function ftask.delay(n, f) table.insert(pila, { t = ngayon + n, co = coroutine.create(f) }) end
local function takbo(hanggang, bawat)
	while #pila > 0 do
		local mi = 1
		for i, q in pila do if q.t < pila[mi].t then mi = i end end
		if pila[mi].t > hanggang then break end
		local q = table.remove(pila, mi)
		ngayon = q.t
		resume(q.co)
		bawat()
	end
	ngayon = hanggang
end

-- ===== Instance proxy =====
local wrap, balot, raw = nil, setmetatable({}, { __mode = "k" }), {}
local function signal()
	local s = { f = {} }
	function s:Connect(f) table.insert(s.f, f) end
	function s:Fire(...) for _, f in s.f do ftask.spawn(f, ...) end end
	return s
end
local SIG = { Triggered = true, Activated = true, OnServerEvent = true, OnClientEvent = true, PlayerAdded = true, PlayerRemoving = true }
local LOKAL = { LocalPlayer = true, CharacterAutoLoads = true, Adornee = true, PrimaryPart = true, Parent = true }
local METHOD = {}
local function un(v) return if type(v) == "table" and raw[v] then raw[v] else v end
local function wrapAll(t) local r = {} for i, v in t do r[i] = wrap(v) end return r end
function wrap(r)
	if r == nil then return nil end
	if balot[r] then return balot[r] end
	local store = {}
	local p = setmetatable({}, {
		__index = function(_, k)
			if SIG[k] then store[k] = store[k] or signal() return store[k] end
			if METHOD[k] then return METHOD[k] end
			if k == "Parent" then
				local ok, v = pcall(function() return r.Parent end) -- nil kapag na-destroy, gaya ng sa Roblox
				return if ok then wrap(v) else nil
			end
			if LOKAL[k] then return store[k] end
			return r[k]
		end,
		__newindex = function(_, k, v)
			if k == "Parent" then r.Parent = un(v) return end
			if LOKAL[k] then store[k] = v return end
			r[k] = un(v)
		end,
		__tostring = function() return r.Name end,
	})
	raw[p] = r
	balot[r] = p
	return p
end
function METHOD.FindFirstChild(s, n) return wrap(raw[s]:FindFirstChild(n)) end
function METHOD.WaitForChild(s, n) return wrap(raw[s]:FindFirstChild(n)) or error("walang " .. n) end
function METHOD.GetChildren(s)
	local ok, v = pcall(function() return raw[s]:GetChildren() end)
	return if ok then wrapAll(v) else {}
end
function METHOD.GetDescendants(s) return wrapAll(raw[s]:GetDescendants()) end
function METHOD.ClearAllChildren(s) raw[s]:ClearAllChildren() end
function METHOD.Destroy(s) raw[s]:Destroy() end
function METHOD.IsA(s, c) return raw[s]:IsA(c) end
function METHOD.Emit() end
function METHOD.GetPivot(s) local pp = s.PrimaryPart return raw[pp].CFrame * raw[pp].PivotOffset end
function METHOD.PivotTo(s, cf)
	local d = cf * s:GetPivot():Inverse()
	for _, x in raw[s]:GetDescendants() do if x:IsA("BasePart") then x.CFrame = d * x.CFrame end end
end

local mgaPlayer, kliyente, log = {}, {}, {}
local Players = wrap(place:GetService("Players"))
function METHOD.GetPlayers() return table.clone(mgaPlayer) end
function METHOD.LoadCharacterAsync() end
function METHOD.FireAllClients(ev, ...) for _, p in mgaPlayer do METHOD.FireClient(ev, p, ...) end end
function METHOD.FireClient(_, p, uri, d)
	table.insert(log, { p = p, uri = uri, d = d })
	kliyente[p].balita:Fire(uri, d)
	kliyente[p].bot(uri, d)
end
function METHOD.Create(_, inst, _, props)
	return { Play = function() for k, v in props do inst[k] = v end end }
end

local tweeninfo = { new = function() return {} end }
local wsp = wrap(place:GetService("Workspace"))
local function env(extra)
	local e = {
		game = { GetService = function(_, n)
			if n == "Players" and extra.player then return { LocalPlayer = extra.player } end
			return wrap(place:GetService(n))
		end },
		workspace = wsp,
		Instance = { new = function(c) return wrap(roblox.Instance.new(c)) end },
		task = ftask, os = { clock = function() return ngayon end }, TweenInfo = tweeninfo,
	}
	for _, n in { "Vector2", "Vector3", "CFrame", "Color3", "UDim", "UDim2", "Enum", "NumberRange", "ColorSequence" } do
		e[n] = roblox[n]
	end
	return e
end
local cache = {}
local function patakbuhin(scr, extra)
	local e = env(extra or {})
	e.require = function(m)
		if not cache[m] then cache[m] = patakbuhin(m) end
		return cache[m]
	end
	return luau.load(raw[scr].Source, { debugName = raw[scr].Name, environment = e })()
end

local SSS = wrap(place:GetService("ServerScriptService"))
local SP = place:GetService("StarterPlayer"):FindFirstChild("StarterPlayerScripts"):FindFirstChild("GameClient")
local RS = wrap(place:GetService("ReplicatedStorage"))

-- Bot: magaling = tamang sagot, malas = laging mali, tulog = hindi sumasagot
local modules
local huli -- pinakahuling pagsubok
local function sali(ugali)
	local r = roblox.Instance.new("Folder")
	r.Name = ugali
	local p = wrap(r)
	local pg = wrap(roblox.Instance.new("Folder"))
	pg.Name = "PlayerGui"
	pg.Parent = p
	local st = { balita = signal(), sagot = false }
	kliyente[p] = st
	st.bot = function(uri, d)
		if uri == "kabanata" then st.sagot = false end
		if uri == "kuwento" then ftask.delay(1, function()
			local b = pg:FindFirstChild("SinoAngTotoo"):FindFirstChild("Usapan"):FindFirstChild("TextButton")
			b.Activated:Fire()
		end) end
		if uri == "oras" and ugali ~= "tulog" and not st.sagot then
			st.sagot = true
			ftask.delay(5, function()
				local n = #huli.kalahok
				local i = if ugali == "magaling" then huli.sagot else huli.sagot % n + 1
				local m = wsp:FindFirstChild("Tauhan"):FindFirstChild(tostring(i))
				for _ = 1, 2 do -- pangalawang pindot: hindi dapat bilangin
					for _, x in m:GetDescendants() do
						if x:IsA("ProximityPrompt") then x.Triggered:Fire(p) end
					end
				end
			end)
		end
	end
	table.insert(mgaPlayer, p)
	Players.PlayerAdded:Fire(p)
	-- ang client ay may sariling Balita/Laktaw na naka-ugnay sa player na ito
	local rs = { WaitForChild = function(_, n)
		if n == "Balita" then return { OnClientEvent = st.balita } end
		return { FireServer = function() RS:FindFirstChild("Laktaw").OnServerEvent:Fire(p) end }
	end }
	local e = env({ player = p })
	local gs = e.game.GetService
	e.game = { GetService = function(s, n) if n == "ReplicatedStorage" then return rs end return gs(s, n) end }
	luau.load(SP.Source, { debugName = "GameClient", environment = e })()
	return p
end

local function dump(path)
	local out = {}
	for _, x in raw[wsp]:GetDescendants() do
		if x:IsA("BasePart") and x.Transparency < 1 then
			local mesh = x:FindFirstChildOfClass("SpecialMesh")
			local hl = x.Parent:FindFirstChildOfClass("Highlight")
			table.insert(out, { s = { x.Size.X, x.Size.Y, x.Size.Z }, cf = { x.CFrame:GetComponents() },
				c = { x.Color.R, x.Color.G, x.Color.B }, k = if x.ClassName == "WedgePart" then "wedge" elseif mesh or (x.ClassName == "Part" and x.Shape == roblox.Enum.PartType.Ball) then "ball" else "block",
				neon = x.Material == roblox.Enum.Material.Neon, a = x.Transparency, hl = hl ~= nil })
		end
	end
	fs.writeFile(path, serde.encode("json", out))
end

-- ===== Takbo =====
modules = SSS:FindFirstChild("Palaisipan")
cache[modules] = patakbuhin(modules)
local orig = cache[modules].gawin
cache[modules].gawin = function(...) huli = orig(...) return huli end

ftask.spawn(function() patakbuhin(SSS:FindFirstChild("GameServer")) end)
local a, b, c = sali("magaling"), sali("malas"), sali("tulog")

local DUMP = _G.DUMP or require("@lune/process").env.DUMP
local nakuha = {}
local function tsek()
	if DUMP then
		local l = log[#log]
		if l and (l.uri == "oras" or l.uri == "resulta") and huli then
			local k = l.uri .. tostring(#huli.kalahok) .. huli.kalahok[1].sino
			if not nakuha[k] then nakuha[k] = true dump(DUMP .. "/" .. k .. ".json") end
		end
	end
	-- walang nakalubog na tauhan: paa sa ibabaw ng entablado (y = 1)
	local f = wsp:FindFirstChild("Tauhan")
	for _, m in f:GetChildren() do
		local cf = m:GetPivot()
		assert(math.abs(cf.Y - 1) < 0.01, "mali ang taas ng tauhan")
	end
end
takbo(900, tsek)

local function bilang(p, uri) local n = 0 for _, l in log do if l.p == p and l.uri == uri then n += 1 end end return n end
local function puntos(p) return p:FindFirstChild("leaderstats"):FindFirstChild("Puntos").Value end
local function unangWakas(p) for _, l in log do if l.p == p and l.uri == "wakas" then return l.d end end end
assert(unangWakas(a).tama == 5 and unangWakas(a).panalo)
assert(unangWakas(b).tama == 0 and unangWakas(c).tama == 0)
assert(puntos(a) > 500 and puntos(b) == 0 and puntos(c) == 0)
assert(bilang(a, "napili") == bilang(b, "napili") and bilang(a, "usap") > 0 and bilang(c, "napili") == 0)
assert(bilang(a, "napili") <= bilang(a, "resulta") + 1, "nabilang ang dobleng pili")
print("OK 3 players:", bilang(a, "wakas"), "tapos na laro, puntos", puntos(a))

-- Umalis sina magaling at tulog sa gitna; dapat tuloy ang laro at masama ang wakas
for _, p in { a, c } do
	table.remove(mgaPlayer, table.find(mgaPlayer, p))
	Players.PlayerRemoving:Fire(p)
end
table.clear(log)
takbo(2000, tsek)
local w
for _, l in log do if l.uri == "wakas" then w = l.d end end
assert(w and w.panalo == false)
print("OK may umalis; masamang wakas")

-- Walang tao, tapos may pumasok ulit
table.clear(mgaPlayer)
Players.PlayerRemoving:Fire(b)
takbo(2300, tsek)
table.clear(log)
local d = sali("magaling")
takbo(3000, tsek)
assert(unangWakas(d).tama == 5)
print("OK solo pagkatapos ma-empty ang server")
