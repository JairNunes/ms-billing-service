process.env.TS_NODE_PROJECT = require('path').join(__dirname, 'tsconfig.json');
process.env.MESSAGING_DRIVER = 'inmemory';
process.env.MP_DRIVER = 'fake';

module.exports = {
  default: {
    require: ['test/bdd/steps/**/*.ts', 'test/bdd/support/**/*.ts'],
    requireModule: ['ts-node/register', 'tsconfig-paths/register'],
    paths: ['test/bdd/features/**/*.feature'],
    format: ['summary'],
  },
};
