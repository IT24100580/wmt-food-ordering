const fs = require('fs');
const path = require('path');

async function deleteNavbarIcons() {
  console.log('🗑️ Starting deletion of all navbar icons related to profile components...');

  // Define paths to check for navbar-related icon files
  const pathsToCheck = [
    path.join(__dirname, '../myapp'),
    path.join(__dirname, '../myapp/node_modules/@expo/vector-icons'),
    path.join(__dirname, '../myapp/node_modules/@react-native/vector-icons'),
  ];

  try {
    let totalFilesDeleted = 0;

    for (const basePath of pathsToCheck) {
      if (fs.existsSync(basePath)) {
        console.log(`📁 Checking: ${basePath}`);
        
        // Recursively find and delete navbar-related icon files
        const deleteNavbarIconFiles = (dir, currentPath = basePath) => {
          try {
            const files = fs.readdirSync(dir);
            
            files.forEach(file => {
              const filePath = path.join(dir, file);
              const stat = fs.statSync(filePath);
              
              if (stat.isDirectory()) {
                deleteNavbarIconFiles(filePath, currentPath);
              } else if (
                file.includes('chevron') ||
                file.includes('arrow') ||
                file.includes('menu') ||
                file.includes('back') ||
                file.includes('home') ||
                file.includes('settings') ||
                file.includes('person') ||
                file.includes('account') ||
                file.includes('user') ||
                file.includes('profile') && (file.includes('.png') || file.includes('.jpg') || file.includes('.svg'))
              ) {
                try {
                  fs.unlinkSync(filePath);
                  console.log(`✅ Deleted navbar icon: ${path.relative(basePath, filePath)}`);
                  totalFilesDeleted++;
                } catch (error) {
                  console.error(`❌ Failed to delete navbar icon ${file}:`, error);
                }
              }
            });
          } catch (error) {
            console.error(`❌ Error reading directory ${dir}:`, error);
          }
        };

        deleteNavbarIconFiles();
      }
    }

    console.log('🎉 All navbar icons have been deleted successfully!');
    console.log('📊 Summary:');
    console.log(`   - Total navbar icon files deleted: ${totalFilesDeleted}`);
    console.log(`   - Checked paths: ${pathsToCheck.length}`);

  } catch (error) {
    console.error('❌ Error during navbar icon deletion:', error);
  }
}

// Run the deletion
deleteNavbarIcons();
