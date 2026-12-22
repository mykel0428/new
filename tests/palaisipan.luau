-- Patakbuhin: luau tests/palaisipan.luau
local K = require("../src/Kuwento") :: any
local P = require("../src/Palaisipan") :: any
local BILANG = { mukha = 4, tanong = 4, kurap = 5, lohika = 3, huli = 4 }

for _, kab in K.Kabanata do
	local pwesto = {}
	for _ = 1, 3000 do
		local g = P.gawin(kab.id, K.Tauhan)
		assert(#g.kalahok == BILANG[kab.id])
		local tama = 0
		for i, k in g.kalahok do
			assert(type(k.linya) == "string")
			if k.tama then
				tama += 1
				assert(i == g.sagot)
			end
			assert(k.gaya == (if kab.id == "huli" then k.tama else not k.tama))
		end
		assert(tama == 1, "dapat iisa ang sagot")
		pwesto[g.sagot] = (pwesto[g.sagot] or 0) + 1

		if kab.id == "lohika" then
			-- subukan ang bawat posibleng totoo; dapat iisa lang ang tugma sa "isa lang ang tama"
			local solusyon = {}
			for r = 1, 3 do
				local totoo = 0
				for i, k in g.kalahok do
					local l = k.linya
					local n = tonumber(string.match(l, "#(%d)"))
					local v
					if string.find(l, "^Ako ang") then v = r == i
					elseif string.find(l, "^Hindi ako") then v = r ~= i
					elseif string.find(l, "^Hindi si") then v = r ~= n
					elseif string.find(l, "^Si #") then v = r == n
					else error(l) end
					if v then totoo += 1 end
				end
				if totoo == 1 then table.insert(solusyon, r) end
			end
			assert(#solusyon == 1 and solusyon[1] == g.sagot, "sirang bugtong")
		end
	end
	for i = 1, BILANG[kab.id] do
		assert((pwesto[i] or 0) > 300, "hindi patas ang pwesto")
	end
	print("OK", kab.id)
end
