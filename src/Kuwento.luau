--!strict
-- KUWENTO: lahat ng teksto ng laro. Dito ka mag-edit ng story, hint at oras.

local Kuwento = {}

Kuwento.Pamagat = "SINO ANG TOTOO?"

-- Bawat fact: isang totoong linya, at mga maling linya na sinasabi ng nagpapanggap.
Kuwento.Tauhan = {
	nena = {
		pangalan = "Aling Nena",
		facts = {
			{
				totoo = "Halika sa tindahan ko! Yung kulay ASUL, hindi ka maliligaw.",
				mali = { "Halika sa tindahan ko! Yung kulay BERDE, hindi ka maliligaw." },
			},
			{
				totoo = "Ang init! Buti na lang may paborito akong HALO-HALO.",
				mali = { "Ang init! Buti na lang may paborito akong MAINIT NA LUGAW." },
			},
		},
	},
	berto = {
		pangalan = "Mang Berto",
		facts = {
			{
				totoo = "May PUSA ba diyan? Naku, ilayo mo! Takot ako diyan!",
				mali = {
					"Ang cute ng mga PUSA, 'no? Lima nga ang alaga ko sa bahay.",
					"Kasama ko lagi sa bangka ang alaga kong PUSA.",
				},
			},
			{
				totoo = "Lalayag na ako mamaya sa bangka kong PULA.",
				mali = {
					"Lalayag na ako mamaya sa bangka kong DILAW.",
					"Kakapintura ko lang ng bangka ko. PUTI pa rin, gaya ng dati.",
				},
			},
		},
	},
	lina = {
		pangalan = "Titser Lina",
		facts = {
			{
				totoo = "May quiz bukas sa SCIENCE. Nag-review ka na ba?",
				mali = { "May quiz bukas sa MUSIC. Nag-review ka na ba?" },
			},
			{
				totoo = "Dala ko lagi ang PAYONG ko, umulan man o umaraw.",
				mali = { "PAYONG? Hindi ako nagdadala niyan kahit kailan." },
			},
		},
	},
	ramon = {
		pangalan = "Kapitan Ramon",
		facts = {
			{
				totoo = "KAPE? Salamat na lang. Hindi ako umiinom niyan.",
				mali = { "Pang-apat ko nang KAPE ito ngayong gabi. Ang sarap!" },
			},
			{
				totoo = "Hinihintay na ako ng ASO kong si Bantay.",
				mali = { "Wala akong ASO. Allergic kasi ako sa balahibo." },
			},
		},
	},
}

Kuwento.Simula = {
	{ "Tagapagsalaysay", "Sa Barangay Salamin, may lumang salamin sa gitna ng plaza. Bilin ng matatanda: huwag itong babasagin." },
	{ "Tagapagsalaysay", "Kagabi, nabasag ito. At may lumabas." },
	{ "Gaya", "Hihihi! Ako si GAYA! Kaya kong maging kahit sino. Pati ikaw!" },
	{ "Tagapagsalaysay", "Ngayon, dumarami ang magkakamukha sa plaza. Ikaw ang detective. Hanapin mo kung sino ang totoo!" },
}

export type Kabanata = {
	id: string,
	pamagat: string,
	layunin: string,
	oras: number,
	kuwento: { { string } },
	paliwanag: string,
}

Kuwento.Kabanata = {
	{
		id = "mukha",
		pamagat = "Kabanata 1: Apat na Aling Nena",
		layunin = "Hanapin ang TOTOONG Aling Nena. Hint: hindi magaya ni Gaya nang tama ang MATA at BIBIG.",
		oras = 60,
		kuwento = {
			{ "Aling Nena", "Detective! Ako ang may-ari ng ASUL na tindahan. Tulungan mo ako!" },
			{ "Aling Nena", "Kumakain lang ako ng paborito kong HALO-HALO, tapos paglingon ko, apat na kami!" },
		},
		paliwanag = "Tuldok ang mata at tuwid na guhit ang bibig ng mga peke.",
	},
	{
		id = "tanong",
		pamagat = "Kabanata 2: Ang Mangingisda",
		layunin = "KAUSAPIN ang bawat Mang Berto. Notebook: takot siya sa PUSA. PULA ang bangka niya.",
		oras = 75,
		kuwento = {
			{ "Aling Nena", "Salamat! Pero si Mang Berto naman ngayon. Perpekto na ang mukha ng mga peke!" },
			{ "Aling Nena", "Tandaan mo: takot si Berto sa PUSA, at PULA ang bangka niya. Hindi iyon alam ni Gaya." },
		},
		paliwanag = "Isa lang ang nagsabi ng tama tungkol kay Mang Berto.",
	},
	{
		id = "kurap",
		pamagat = "Kabanata 3: Huwag Kang Kukurap",
		layunin = "Pagmasdan nang mabuti. Ang TOTOONG Titser Lina lang ang KUMUKURAP.",
		oras = 60,
		kuwento = {
			{ "Mang Berto", "Si Titser Lina ang sumunod! Siya ang nagtuturo ng SCIENCE, at lagi siyang may PAYONG." },
			{ "Gaya", "Hihihi! Kabisado ko na ang lahat ng sagot niya. Wala nang silbi ang mga tanong mo!" },
			{ "Mang Berto", "Pero detective, napansin mo ba? Hindi marunong kumurap si Gaya." },
		},
		paliwanag = "Isa lang ang kumurap. Nakalimutan iyon ng mga peke.",
	},
	{
		id = "lohika",
		pamagat = "Kabanata 4: Isang Katotohanan",
		layunin = "Tatlong Kapitan, tatlong pahayag. ISA LANG sa mga pahayag ang TAMA. Sino ang totoong Kapitan?",
		oras = 100,
		kuwento = {
			{ "Titser Lina", "Si Kapitan Ramon na lang ang kulang. Ayaw niya sa KAPE, at may ASO siyang si Bantay." },
			{ "Gaya", "Bugtong naman! Nilito ko silang tatlo, kaya ISA LANG ang magsasabi ng tama." },
			{ "Titser Lina", "Mag-ingat: puwedeng mali ang sabihin ng totoong Kapitan! Subukan mong ipagpalagay na totoo ang bawat isa." },
		},
		paliwanag = "", -- ginagawa ng Palaisipan batay sa sagot
	},
	{
		id = "huli",
		pamagat = "Huling Kabanata: Nasaan si Gaya?",
		layunin = "BALIKTAD NA! Isa sa apat ay si GAYA. Kausapin sila, alalahanin ang kuwento, at ituro ang PEKE.",
		oras = 90,
		kuwento = {
			{ "Kapitan Ramon", "Kumpleto na kaming apat! Teka... bakit parang may mali sa isa sa amin?" },
			{ "Gaya", "Hihihi! Isa na ako sa kanila. Natatandaan mo ba ang lahat ng ikinuwento nila?" },
		},
		paliwanag = "May maling nasabi ang isa sa kanila tungkol sa sarili niya.",
	},
} :: { Kabanata }

-- Lalabas kapag may nakakuha ng 3 pataas na tamang sagot.
Kuwento.WakasMaganda = {
	{ "Gaya", "Nahuli mo ako... Pasensya na. Matagal akong mag-isa sa loob ng salamin." },
	{ "Gaya", "Akala ko, kapag kamukha ko kayo, magiging kaibigan ko rin kayo." },
	{ "Aling Nena", "Hay naku, bata ka. Hindi mo kailangang manggaya. Halika, mag-halo-halo tayo!" },
	{ "Tagapagsalaysay", "Mula noon, may bagong kapitbahay ang Barangay Salamin. At sa unang pagkakataon, sarili niyang mukha ang suot niya." },
}

Kuwento.WakasMasama = {
	{ "Gaya", "Hihihi! Naloko ko kayong lahat!" },
	{ "Tagapagsalaysay", "Kinaumagahan, normal ang lahat sa barangay. Masayang nagbukas ng tindahan si Aling Nena." },
	{ "Tagapagsalaysay", "Pero tuldok ang mga mata niya... at tuwid na guhit ang kanyang ngiti." },
	{ "Tagapagsalaysay", "Subukan mo ulit, detective." },
}

return Kuwento
