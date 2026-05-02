const fs = require('fs');
const path = require('path');

async function deleteUserIcons() {
  console.log('🗑️ Starting deletion of all user management icons...');

  // Define paths to check for icon-related files
  const pathsToCheck = [
    path.join(__dirname, '../myapp'),
    path.join(__dirname, '../myapp/node_modules/@expo/vector-icons'),
    path.join(__dirname, '../myapp/node_modules/@react-native/vector-icons'),
    path.join(__dirname, '../myapp/assets/images'),
  ];

  try {
    let totalFilesDeleted = 0;

    for (const basePath of pathsToCheck) {
      if (fs.existsSync(basePath)) {
        console.log(`📁 Checking: ${basePath}`);
        
        // Recursively find and delete icon files
        const deleteIconFiles = (dir, currentPath = basePath) => {
          try {
            const files = fs.readdirSync(dir);
            
            files.forEach(file => {
              const filePath = path.join(dir, file);
              const stat = fs.statSync(filePath);
              
              if (stat.isDirectory()) {
                deleteIconFiles(filePath, currentPath);
              } else if (
                file.includes('icon') ||
                file.includes('Icon') ||
                file.includes('logo') ||
                file.includes('avatar') ||
                file.includes('profile') && file.includes('.png') ||
                file.includes('profile') && file.includes('.jpg') ||
                file.includes('profile') && file.includes('.jpeg') ||
                file.includes('profile') && file.includes('.svg') ||
                file.endsWith('.ico')
              ) {
                try {
                  fs.unlinkSync(filePath);
                  console.log(`✅ Deleted: ${path.relative(basePath, filePath)}`);
                  totalFilesDeleted++;
                } catch (error) {
                  console.error(`❌ Failed to delete ${file}:`, error);
                }
              }
            });
          } catch (error) {
            console.error(`❌ Error reading directory ${dir}:`, error);
          }
        };

        deleteIconFiles();
      }
    }

    console.log('🎉 All user management icons have been deleted successfully!');
    console.log('📊 Summary:');
    console.log(`   - Total icon files deleted: ${totalFilesDeleted}`);
    console.log(`   - Checked paths: ${pathsToCheck.length}`);

  } catch (error) {
    console.error('❌ Error during icon deletion:', error);
  }
}

// Run the deletion
deleteUserIcons();
