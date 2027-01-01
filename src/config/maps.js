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
