--!strict
-- PALAISIPAN: gumagawa ng random na pagsubok sa bawat kabanata. Server lang ang may alam ng sagot.

export type Kalahok = {
	sino: string,
	linya: string,
	tama: boolean, -- ito ba ang dapat ituro?
	gaya: boolean, -- si Gaya ba ito?
	pekengMukha: boolean,
	kumukurap: boolean,
}
export type Pagsubok = { kalahok: { Kalahok }, sagot: number, paliwanag: string? }

local Palaisipan = {}

local function haluin<T>(t: { T }): { T }
	for i = #t, 2, -1 do
		local j = math.random(i)
		t[i], t[j] = t[j], t[i]
	end
	return t
end

local function bago(sino: string, linya: string, gaya: boolean): Kalahok
	return { sino = sino, linya = linya, tama = not gaya, gaya = gaya, pekengMukha = false, kumukurap = true }
end

local function hanapin(kalahok: { Kalahok }): number
	for i, k in kalahok do
		if k.tama then
			return i
		end
	end
	error("Walang tamang sagot")
end

local gumawa: { [string]: (any) -> Pagsubok } = {}

function gumawa.mukha(_tauhan)
	local t = {}
	for i = 1, 4 do
		local k = bago("nena", "Ako ang totoong Aling Nena! Tingnan mo ang mukha ko!", i > 1)
		k.pekengMukha = i > 1
		table.insert(t, k)
	end
	haluin(t)
	return { kalahok = t, sagot = hanapin(t) }
end

function gumawa.tanong(tauhan)
	local facts = tauhan.berto.facts
	local mali = {}
	for _, f in facts do
		for _, m in f.mali do
			table.insert(mali, m)
		end
	end
	haluin(mali)
	local t = { bago("berto", facts[math.random(#facts)].totoo, false) }
	for i = 1, 3 do
		table.insert(t, bago("berto", mali[i], true))
	end
	haluin(t)
	return { kalahok = t, sagot = hanapin(t) }
end

function gumawa.kurap(_tauhan)
	local t = {}
	for i = 1, 5 do
		local k = bago("lina", "Ako si Titser Lina. SCIENCE ang itinuturo ko, at heto ang PAYONG ko.", i > 1)
		k.kumukurap = i == 1
		table.insert(t, k)
	end
	haluin(t)
	return { kalahok = t, sagot = hanapin(t) }
end

-- Dalawang uri ng bugtong; pareho silang may iisang solusyon (tingnan ang tests/).
function gumawa.lohika(_tauhan)
	local p = haluin({ 1, 2, 3 })
	local a, b, c = p[1], p[2], p[3]
	local linya: { string } = {}
	local sagot: number
	if math.random(2) == 1 then
		linya[a] = "Ako ang totoong Kapitan."
		linya[b] = "Hindi ako ang totoong Kapitan."
		linya[c] = `Hindi si #{a} ang totoong Kapitan.`
		sagot = b
	else
		linya[a] = `Si #{b} ang totoong Kapitan.`
		linya[b] = "Hindi ako ang totoong Kapitan."
		linya[c] = "Hindi ako ang totoong Kapitan."
		sagot = c
	end
	local t = {}
	for i = 1, 3 do
		table.insert(t, bago("ramon", linya[i], i ~= sagot))
	end
	return {
		kalahok = t,
		sagot = sagot,
		paliwanag = `Kung si #{sagot} ang totoo, isang pahayag lang ang tama. Sa iba, dalawa ang nagiging tama.`,
	}
end

function gumawa.huli(tauhan)
	local t = {}
	local peke = math.random(4)
	for i, sino in { "nena", "berto", "lina", "ramon" } do
		local fact = tauhan[sino].facts[math.random(#tauhan[sino].facts)]
		local siGaya = i == peke
		local k = bago(sino, if siGaya then fact.mali[math.random(#fact.mali)] else fact.totoo, siGaya)
		k.tama = siGaya -- baliktad: si Gaya ang hinahanap
		table.insert(t, k)
	end
	haluin(t)
	return { kalahok = t, sagot = hanapin(t) }
end

function Palaisipan.gawin(id: string, tauhan: any): Pagsubok
	return gumawa[id](tauhan)
end

return Palaisipan
