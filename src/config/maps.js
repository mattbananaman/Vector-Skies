'use strict';

// Single Responsibility & Open/Closed: Data-driven map biomes & dynamic weather presets.
(function (root) {
  const VS = (root.VectorSkies = root.VectorSkies || {});

  VS.MAPS = Object.freeze({
    temperate: {
      id: 'temperate', name: 'TEMPERATE',
      fields: ['#687b51', '#888e63', '#a29869', '#788b59', '#526e4a', '#879465'],
      horizon: [204, 222, 237], zenith: [47, 91, 157], backdrop: '#a3aa93', highBackdrop: '#a5b7bb',
      ridge: '#879b97', water: '#648995', shore: '#b0a78a', shadow: '#2d372b',
      treeTrunk: '#554a36', treeCanopy: ['#3e5941', '#526d4c'], grass: ['#4c6d38', '#628244', '#72914e'], treeMod: 5, hillScale: 1.0,
      wall: '#bbb198', roofA: '#a1624a', roofB: '#89756a',
    },
    desert: {
      id: 'desert', name: 'DESERT',
      fields: ['#c9ab78', '#d4b884', '#bc9a67', '#cfb17e', '#b38f5e', '#d9be8d'],
      horizon: [242, 224, 194], zenith: [64, 114, 168], backdrop: '#cbb38a', highBackdrop: '#c4b8a1',
      ridge: '#b59973', water: '#7c8c78', shore: '#b39567', shadow: '#6b563c',
      treeTrunk: '#6e583b', treeCanopy: ['#5f6e3f', '#737f4b'], grass: ['#8a8052', '#9b8d5b', '#756e48'], treeMod: 1, hillScale: 1.15,
      wall: '#d9c6a3', roofA: '#b88f63', roofB: '#a89376',
    },
    tundra: {
      id: 'tundra', name: 'TUNDRA',
      fields: ['#cfd9de', '#c0ccd3', '#d9e1e4', '#b4c2cb', '#c6d1d6', '#e0e7ea'],
      horizon: [214, 227, 238], zenith: [54, 86, 134], backdrop: '#c4cfd6', highBackdrop: '#b9c6d0',
      ridge: '#94a7b5', water: '#82a7bd', shore: '#b8c7d1', shadow: '#6a7a88',
      treeTrunk: '#4d4741', treeCanopy: ['#455e57', '#6c8480'], grass: ['#788c86', '#8d9e98', '#627570'], treeMod: 3, hillScale: 0.92,
      wall: '#c2c8cc', roofA: '#687985', roofB: '#7a8a94',
    },
    city: {
      id: 'city', name: 'CITY',
      fields: ['#696f73', '#5f666b', '#74797a', '#646b6e', '#5a6362', '#6e7375'],
      horizon: [195, 212, 228], zenith: [44, 78, 132], backdrop: '#7f878c', highBackdrop: '#99a5ad',
      ridge: '#6f7b85', water: '#4e7385', shore: '#84888a', shadow: '#2d3236',
      treeTrunk: '#544a3c', treeCanopy: ['#456343', '#587850'], grass: ['#4f6e3f', '#617f4d', '#547343'], treeMod: 2, hillScale: 0.22,
      wall: '#9aa3ab', roofA: '#6b747d', roofB: '#7d868f',
    },
    battlefield: {
      id: 'battlefield', name: 'BATTLEFIELD',
      fields: ['#695a44', '#7a684d', '#544a3b', '#877254', '#474137', '#615644'],
      horizon: [176, 174, 170], zenith: [64, 72, 82], backdrop: '#7a7872', highBackdrop: '#8d8c88',
      ridge: '#5e5c56', water: '#3e4c4f', shore: '#6e604a', shadow: '#221f1a',
      treeTrunk: '#383228', treeCanopy: ['#444934', '#383b2c'], grass: ['#5c553b', '#4a4530', '#695f44'], treeMod: 3, hillScale: 0.92,
      wall: '#968b7a', roofA: '#544c44', roofB: '#44403b',
      hasSAMs: true,
    },
    cherryblossom: {
      id: 'cherryblossom', name: 'CHERRY BLOSSOM',
      fields: ['#739458', '#86a667', '#67874f', '#95b074', '#7ea162', '#8eab6f'],
      horizon: [248, 224, 236], zenith: [76, 128, 198], backdrop: '#d9c5ce', highBackdrop: '#cfd8e4',
      ridge: '#9ba8b8', water: '#4f8aa8', shore: '#d4c8b0', shadow: '#3c4738',
      treeTrunk: '#5c4338', treeCanopy: ['#f4a7c4', '#ffd3e3'], grass: ['#628a46', '#7ba35c', '#f2b8ce'], treeMod: 5, hillScale: 1.05,
      wall: '#ece6da', roofA: '#3b434d', roofB: '#a83c32',
      sakuraPetals: true,
    },
    volcanic: {
      id: 'volcanic', name: 'VOLCANIC ISLAND',
      fields: ['#3e3c3a', '#4a443e', '#333130', '#544940', '#2d2b2a', '#473e38'],
      horizon: [216, 146, 114], zenith: [52, 46, 68], backdrop: '#6b554e', highBackdrop: '#786662',
      ridge: '#4f3e38', water: '#224c64', shore: '#383432', shadow: '#1b1817',
      treeTrunk: '#3a3028', treeCanopy: ['#3b4d34', '#4a5c3d'], grass: ['#4a5236', '#3d452e', '#594836'], treeMod: 4, hillScale: 1.48,
      wall: '#6e665f', roofA: '#4a423d', roofB: '#5c483d',
      oceanRadius: 5600, hasBoats: true, volcanic: true,
    },
    tokyo: {
      id: 'tokyo', name: 'TOKYO, JAPAN',
      fields: ['#69756d', '#738275', '#646e70', '#7a8a78', '#5e696b', '#6d7a72'],
      horizon: [214, 224, 238], zenith: [48, 92, 162], backdrop: '#9aa6b0', highBackdrop: '#aebcc7',
      ridge: '#7c8b99', water: '#3b6d8c', shore: '#9ea3a6', shadow: '#2d3338',
      treeTrunk: '#524036', treeCanopy: ['#456b44', '#f2aac4'], grass: ['#547a46', '#678d57', '#4e6f42'], treeMod: 5, hillScale: 0.42,
      wall: '#c8ced4', roofA: '#3e4a52', roofB: '#8e3d36',
      oceanRadius: 6800, hasBoats: true, urban: true,
    },
    india: {
      id: 'india', name: 'INDIA (TAJ MAHAL)',
      fields: ['#9e9b5c', '#b4a668', '#869454', '#c2ae72', '#949a5a', '#ab9e64'],
      horizon: [246, 222, 188], zenith: [54, 108, 174], backdrop: '#cbb896', highBackdrop: '#c9c2b2',
      ridge: '#a89678', water: '#4a8a9c', shore: '#cbb484', shadow: '#544a34',
      treeTrunk: '#5e4934', treeCanopy: ['#446936', '#5a7f44'], grass: ['#6b8544', '#859652', '#5c753c'], treeMod: 5, hillScale: 0.62,
      wall: '#e6d5b8', roofA: '#c47b50', roofB: '#d9b584',
    },
    manhattan: {
      id: 'manhattan', name: 'MANHATTAN, NYC',
      fields: ['#62696e', '#5a6166', '#6c7378', '#565d63', '#666d72', '#5f666b'],
      horizon: [198, 216, 234], zenith: [38, 78, 142], backdrop: '#7e8a94', highBackdrop: '#98a6b2',
      ridge: '#6a7884', water: '#345e78', shore: '#8a8e90', shadow: '#262b30',
      treeTrunk: '#4d4438', treeCanopy: ['#3f633e', '#53784d'], grass: ['#4a6e3d', '#5d824c', '#456638'], treeMod: 4, hillScale: 0.22,
      wall: '#9aa4ad', roofA: '#646e78', roofB: '#7a848e',
      oceanRadius: 4600, hasBoats: true, urban: true,
    },
    taipei: {
      id: 'taipei', name: 'TAIPEI, TAIWAN',
      fields: ['#2e5c35', '#3b6e40', '#486b4a', '#26522e', '#447546', '#36613b'],
      horizon: [208, 224, 238], zenith: [40, 88, 162], backdrop: '#7d9b8c', highBackdrop: '#98b2b4',
      ridge: '#496e5e', water: '#246685', shore: '#b5aa8e', shadow: '#1f2e22',
      treeTrunk: '#4a3d30', treeCanopy: ['#24542c', '#386e3c'], grass: ['#386b36', '#4a7d44', '#2e5e2e'], treeMod: 5, hillScale: 1.25,
      wall: '#c2ccd2', roofA: '#5f727d', roofB: '#7c8a91',
      oceanRadius: 5600, hasBoats: true, urban: true,
    },
    florida: {
      id: 'florida', name: 'FLORIDA COAST',
      fields: ['#6ca34b', '#7eb558', '#5c943e', '#f2ece0', '#74ab52', '#ebe4d4'],
      horizon: [176, 228, 250], zenith: [18, 108, 212], backdrop: '#9cd8e8', highBackdrop: '#aadcf0',
      ridge: '#7ec4d4', water: '#16c2b8', shore: '#f6f2e8', shadow: '#324432',
      treeTrunk: '#6e5842', treeCanopy: ['#3a7a32', '#529642'], grass: ['#54943e', '#6ca850', '#82ba62'], treeMod: 5, hillScale: 0.14,
      wall: '#f4f6f8', roofA: '#d4825a', roofB: '#58b4c4',
      oceanRadius: 5200, hasBoats: true, coastal: true,
    },
    antarctica: {
      id: 'antarctica', name: 'ANTARCTICA',
      fields: ['#eaf3f8', '#dcebf4', '#f2f8fc', '#cfe2ef', '#e3eff7', '#f6fbfe'],
      horizon: [212, 226, 238], zenith: [32, 62, 114], backdrop: '#c4d4e0', highBackdrop: '#b8ccdc',
      ridge: '#3a4652', water: '#142d42', shore: '#e2f1fa', shadow: '#4c667a',
      treeTrunk: '#7ca2ba', treeCanopy: ['#cfe8f7', '#e6f4fc'], grass: ['#c8e0ef', '#d8ecf7', '#b4d2e6'], treeMod: 0, hillScale: 1.18,
      wall: '#d8e4ec', roofA: '#c94c38', roofB: '#3f6e8c',
      oceanRadius: 3600, hasBoats: true, arcticFrost: true,
    },
  });

  VS.WEATHERS = Object.freeze({
    sunny: {
      id: 'sunny', name: 'SUNNY',
      horizon: [152, 206, 250], zenith: [24, 92, 198],
      cloudColor: 'rgba(252,254,255,0.82)', cloudShade: 'rgba(196,214,232,0.55)',
      fogMult: 1.0, rain: 0, thunder: false,
    },
    sunset: {
      id: 'sunset', name: 'SUNSET',
      horizon: [248, 152, 92], zenith: [34, 52, 124],
      cloudColor: 'rgba(255,198,148,0.82)', cloudShade: 'rgba(164,96,108,0.55)',
      fogMult: 1.05, rain: 0, thunder: false,
    },
    foggy: {
      id: 'foggy', name: 'FOGGY',
      horizon: [204, 216, 226], zenith: [152, 170, 186],
      cloudColor: 'rgba(228,236,242,0.88)', cloudShade: 'rgba(182,194,206,0.72)',
      fogMult: 3.85, rain: 0, thunder: false,
    },
    rainy: {
      id: 'rainy', name: 'RAINY',
      horizon: [134, 156, 176], zenith: [54, 78, 108],
      cloudColor: 'rgba(162,174,186,0.82)', cloudShade: 'rgba(98,112,126,0.65)',
      fogMult: 1.45, rain: 75, thunder: false,
    },
    thunder: {
      id: 'thunder', name: 'THUNDERSTORM',
      horizon: [92, 106, 126], zenith: [30, 42, 64],
      cloudColor: 'rgba(112,120,134,0.88)', cloudShade: 'rgba(62,70,84,0.72)',
      fogMult: 1.65, rain: 125, thunder: true,
    },
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
