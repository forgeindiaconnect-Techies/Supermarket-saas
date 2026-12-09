const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Limit Metro workers to 2 for 8 GB RAM Windows laptops to prevent memory thrashing
config.maxWorkers = 2;

module.exports = config;
