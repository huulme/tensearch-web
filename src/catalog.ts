export type CatalogGame = {
	titleId: string;
	name: string;
	released?: string;
	publisher?: string;
	icon?: string;
	bannerUrl?: string;
	summary?: string;
	categories?: string[];
};

export type CatalogListing = {
	page: number;
	pageCount: number;
	games: Pick<CatalogGame, 'titleId' | 'name' | 'publisher' | 'released'>[];
};

export type CatalogPageData = {
	game?: CatalogGame;
	listing?: CatalogListing;
};

export const catalog: CatalogGame[] = [
	{
		titleId: '0100000000010000',
		name: 'Super Mario Odyssey',
		released: '2017-10-27',
		publisher: 'Nintendo',
		icon: 'ad4d31f664a1ce704f0219da2805f8459595bc3c01c3f04df2e32ba34a05b8c6.jpg',
		summary: 'Mario and Cappy travel between kingdoms in a 3D platformer built around collecting Power Moons and taking control of enemies and objects.',
	},
	{
		titleId: '010015100B514000',
		name: 'Super Mario Bros. Wonder',
		released: '2023-10-20',
		publisher: 'Nintendo',
		icon: 'bf2fca7eed5ad7ec96d03025907ea52c3efe168e02c8be96e868d8430a247a57.jpg',
		summary: 'This side-scrolling adventure takes Mario to the Flower Kingdom, where Wonder Flowers change how individual courses look and play.',
	},
	{
		titleId: '0100152000022000',
		name: 'Mario Kart 8 Deluxe',
		released: '2017-04-28',
		publisher: 'Nintendo',
		icon: '55e0720b1a064e28b5df173d30b343ecd91287dc86942f833ffbf979a7a66ec9.jpg',
		summary: 'The Switch edition of Mario Kart 8 includes a redesigned Battle Mode. The Booster Course Pass is a separate add-on with additional race tracks.',
	},
	{
		titleId: '01007EF00011E000',
		name: 'The Legend of Zelda: Breath of the Wild',
		released: '2017-03-03',
		publisher: 'Nintendo',
		icon: 'd3c210e61e8487200fc4c344987243a60257838187a69a6a81c42d7447d5d192.jpg',
		summary: 'Link explores an open-world Hyrule, solving shrines and reclaiming the Divine Beasts. This is the Switch title ID, which is distinct from the Wii U release.',
	},
	{
		titleId: '0100F2C0115B6000',
		name: 'The Legend of Zelda: Tears of the Kingdom',
		released: '2023-05-12',
		publisher: 'Nintendo',
		icon: '4b53da7ca4b118fe37c8b8040609b84dc63214d6131c51592486de9bf29ef29c.jpg',
		summary: 'The sequel to Breath of the Wild adds sky islands, the underground Depths, and Ultrahand construction. This record is for the original Switch edition.',
	},
	{
		titleId: '01008CF01BAAC000',
		name: 'The Legend of Zelda: Echoes of Wisdom',
		released: '2024-09-26',
		publisher: 'Nintendo',
		icon: '2dc088f59a77a690046661216ae33948dc72dfe91675cf19d7d7ac757856bfc1.jpg',
		summary: 'Princess Zelda uses the Tri Rod to recreate objects and monsters as echoes, which help her cross obstacles and solve puzzles in Hyrule.',
	},
	{
		titleId: '01000B900D8B0000',
		name: 'Cadence of Hyrule: Crypt of the NecroDancer Featuring The Legend of Zelda',
		released: '2019-06-13',
		publisher: 'Nintendo',
		icon: '1972ebb4a507e7d83c7d4592ae4702ebdc5bf3738659644bc29c243b144782ee.jpg',
		summary: 'Explore a randomly generated Hyrule as Link, Zelda, or Cadence, timing movement and combat to remixes of music from The Legend of Zelda.',
	},
	{
		titleId: '0100A3D008C5C000',
		name: 'Pokémon Scarlet',
		released: '2022-11-18',
		publisher: 'Nintendo',
		icon: 'fa0f7bba88e0bc9b24cb0a2d1707990a6bc2c59480d22b821114d1a57762fafc.jpg',
		summary: 'Explore the Paldea region with Koraidon in the Scarlet version. Scarlet and Violet are separate releases with distinct title IDs and version-exclusive Pokémon.',
	},
	{
		titleId: '01008F6008C5E000',
		name: 'Pokémon Violet',
		released: '2022-11-18',
		publisher: 'Nintendo',
		icon: '572379cee509d9dcd8ca11f8d41217d34889ea83c44aa320e22b7dd87093cedc.jpg',
		summary: 'Explore the Paldea region with Miraidon in the Violet version. This title ID identifies the base game, separate from Pokémon Scarlet and The Hidden Treasure of Area Zero add-on.',
	},
	{
		titleId: '01004D300C5AE000',
		name: 'Kirby and the Forgotten Land',
		released: '2022-03-25',
		publisher: 'Nintendo',
		icon: '2cbe1b8750ccd744a005beabcf9d2e12a8fb9d0c69a9b06fff66dad064cf138f.jpg',
		summary: 'Kirby rescues Waddle Dees in 3D stages and uses Mouthful Mode to control everyday objects. This record is for the original Switch edition.',
	},
	{
		titleId: '01006B601380E000',
		name: 'Kirby’s Return to Dream Land Deluxe',
		released: '2023-02-24',
		publisher: 'Nintendo',
		icon: '47e857e1fca6f4dba5b2f4edf371742bf31b3ac050009834584c08442a04427c.jpg',
		summary: 'This Switch version of the Wii platformer adds the Magolor Epilogue, new Copy Abilities, and the Merry Magoland minigame park.',
	},
	{
		titleId: '010093801237C000',
		name: 'Metroid Dread',
		released: '2021-10-08',
		publisher: 'Nintendo',
		icon: '924b1b82bc75719dba325773795096359df9e6b4be0de77efa90b0e3039c6fff.jpg',
		summary: 'Samus explores planet ZDR in a side-scrolling adventure and must evade E.M.M.I. robots while recovering abilities that open new routes.',
	},
	{
		titleId: '010012101468C000',
		name: 'Metroid Prime Remastered',
		released: '2023-02-08',
		publisher: 'Nintendo',
		icon: '25259ab4d90f092e66e9509f01f4f9fadf7e648bcd7c901a2b229033abbaeacc.jpg',
		summary: 'The remaster of the first-person GameCube adventure brings Samus’s exploration of Tallon IV to Switch with updated visuals and dual-stick controls.',
	},
	{
		titleId: '01006F8002326000',
		name: 'Animal Crossing: New Horizons',
		released: '2020-03-20',
		publisher: 'Nintendo',
		icon: '4a320d37cd85f49d6e4a675b6d7b82f5ad13ae10b212d5b220fe4208c7d7c2f8.jpg',
		summary: 'Build and decorate an island community in this life simulation game. This title ID is for the base game, separate from the Island Transfer Tool and Happy Home Paradise.',
	},
	{
		titleId: '01006A800016E000',
		name: 'Super Smash Bros. Ultimate',
		released: '2018-12-07',
		publisher: 'Nintendo',
		icon: '08af58551a19df2a73ccb36f720388434a1965776b34675c6f69af3f93280330.jpg',
		summary: 'This crossover fighting game brings back every fighter from previous Smash Bros. games at launch. Additional fighters are sold separately through the Fighters Passes.',
	},
	{
		titleId: '0100C2500FC20000',
		name: 'Splatoon 3',
		released: '2022-09-09',
		publisher: 'Nintendo',
		icon: '1a9980faeec7c32f7e3458ad2785e46ceb0324e0325a63ac4499d7d3958abcec.jpg',
		summary: 'Splatoon 3 combines multiplayer Turf War, cooperative Salmon Run, and a single-player campaign. This is the full game rather than the pre-release Splatfest demo.',
	},
	{
		titleId: '0100B7C00933A000',
		name: 'Pikmin 4',
		released: '2023-07-21',
		publisher: 'Nintendo',
		icon: '06471c4bb150ff3f0a75afdaebf9891b0904ceeba003a4e888258c9cacd3c540.jpg',
		summary: 'Lead Pikmin and the rescue pup Oatchi to recover treasure and find castaways. Pikmin 4 adds night expeditions as well as underground caves.',
	},
	{
		titleId: '010074F013262000',
		name: 'Xenoblade Chronicles 3',
		released: '2022-07-29',
		publisher: 'Nintendo',
		icon: 'be4402ec6556f50be0ec05ee9745061d69fcd970c5cc6b8aa134cbab9291c07e.jpg',
		summary: 'Six soldiers from rival nations travel across Aionios in this role-playing game. Future Redeemed is a separate story included in the Expansion Pass.',
	},
	{
		titleId: '0100633007D48000',
		name: 'Hollow Knight',
		released: '2018-06-12',
		publisher: 'Team Cherry',
		icon: '91540557d07599fd6b8d63e544320fc682e71ec8d30f2b7c3d13568af18323be.jpg',
		summary: 'Explore the underground kingdom of Hallownest, gaining movement abilities and equipping charms to reach new areas in Team Cherry’s original Hollow Knight.',
	},
	{
		titleId: '010013C00E930000',
		name: 'Hollow Knight: Silksong',
		released: '2025-09-04',
		publisher: 'Team Cherry',
		icon: 'c4b30420e548de5143759a7eb2c8a272304cdd72020b3d07667e6f7d2069a854.jpg',
		summary: 'Hornet takes the lead in this follow-up to Hollow Knight, ascending the kingdom of Pharloom with acrobatic movement and craftable tools.',
	},
	{
		titleId: '0100535012974000',
		name: 'Hades',
		released: '2020-09-17',
		publisher: 'Supergiant Games',
		icon: 'ffb4843fac25d064a2d461e1c285d1face4caca8c7d6e817904e3ed12cc7c777.jpg',
		summary: 'Play as Zagreus and attempt to escape the Greek underworld in repeat runs that unlock weapons, dialogue, and boons from the Olympian gods.',
	},
	{
		titleId: '0100E65002BB8000',
		name: 'Stardew Valley',
		released: '2017-10-05',
		publisher: 'ConcernedApe',
		icon: '2c2d14a11ac7ee9439cfc88449360d238db52cedd921ac31309eea04053c08e7.jpg',
		summary: 'Restore a farm near Pelican Town and spend the seasons growing crops, fishing, mining, and meeting residents. This entry identifies the Nintendo Switch release.',
	},
	{
		titleId: '01002B30028F6000',
		name: 'Celeste',
		released: '2018-01-25',
		publisher: 'Maddy Makes Games',
		icon: '64a18f84f1ff5bdcf5ccfe4c89a8b1fc4642d8afc281001cc62b36f0396aef4b.jpg',
		summary: 'Help Madeline climb Celeste Mountain in a precision platformer built around jumps, wall climbs, and air dashes, with Assist Mode for adjustable difficulty.',
	},
];

const byTitleId = new Map(catalog.map((game) => [game.titleId, game]));

export function findCatalogGame(titleId: string) {
	return byTitleId.get(titleId.toUpperCase());
}

export function catalogIcon(game: CatalogGame) {
	if (!game.icon || game.icon.startsWith('https://')) return game.icon;
	return `https://img-eshop.cdn.nintendo.net/i/${game.icon}`;
}

export function catalogPagePath(page = 1) {
	return page === 1 ? '/games/' : `/games/page/${page}/`;
}

export function gamePath(titleId: string) {
	return `/game/${encodeURIComponent(titleId.toUpperCase())}/`;
}
