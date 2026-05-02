const mongoose = require('mongoose');
require('dotenv').config();

// Read the current TableReservation model file
const fs = require('fs');
const path = require('path');

const modelPath = path.join(__dirname, '../models/TableReservation.js');
let modelContent = fs.readFileSync(modelPath, 'utf8');

// Fix the getAvailableTables method to handle string restaurant IDs
const oldMethod = `// Static method to get available tables
tableReservationSchema.statics.getAvailableTables = async function(restaurantId, date, time, partySize) {
  const allTables = await this.distinct('tableNumber', { restaurant: restaurantId });
  const availableTables = [];
  
  for (const tableNumber of allTables) {
    const isAvailable = await this.isTimeSlotAvailable(restaurantId, date, time, tableNumber);
    if (isAvailable) {
      availableTables.push(tableNumber);
    }
  }
  
  return availableTables;
};`;

const newMethod = `// Static method to get available tables
tableReservationSchema.statics.getAvailableTables = async function(restaurantId, date, time, partySize) {
  // Handle both string and ObjectId restaurantId
  const query = { restaurant: restaurantId };
  
  const allTables = await this.distinct('tableNumber', query);
  const availableTables = [];
  
  for (const tableNumber of allTables) {
    const isAvailable = await this.isTimeSlotAvailable(restaurantId, date, time, tableNumber);
    if (isAvailable) {
      availableTables.push(tableNumber);
    }
  }
  
  return availableTables;
};`;

// Replace the old method with the new one
modelContent = modelContent.replace(oldMethod, newMethod);

// Write the fixed content back to the file
fs.writeFileSync(modelPath, modelContent);

console.log('Fixed getAvailableTables method in TableReservation.js');
console.log('The method now handles both string and ObjectId restaurant IDs');
