// migrations/20231005000000-remove-currentProject-field.js
'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const columns = await queryInterface.describeTable('Users', { schema: 'public' });
    if (columns.currentProject) {
      await queryInterface.removeColumn('Users', 'currentProject', { schema: 'public' });
    }
  },

  down: async (queryInterface, Sequelize) => {
    const columns = await queryInterface.describeTable('Users', { schema: 'public' });
    if (!columns.currentProject) {
      await queryInterface.addColumn(
        'Users',
        'currentProject',
        {
          type: Sequelize.STRING,
          allowNull: true,
        },
        { schema: 'public' }
      );
    }
  },
};
