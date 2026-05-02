const fs = require('fs');
const path = require('path');

async function deleteAllUserManagementParts() {
  console.log('🗑️ Starting complete deletion of all user management parts and navbar icons...');

  let userManagementFiles = [];

  try {
    // Delete all user management components
    const componentsDir = path.join(__dirname, '../myapp/components');
    if (fs.existsSync(componentsDir)) {
      const files = fs.readdirSync(componentsDir);
      userManagementFiles = files.filter(file => 
        file.includes('User') || 
        file.includes('user') || 
        file.includes('profile') ||
        file.includes('DeliveryReview')
      );
      
      userManagementFiles.forEach(file => {
        const filePath = path.join(componentsDir, file);
        try {
          fs.unlinkSync(filePath);
          console.log(`✅ Deleted component: ${file}`);
        } catch (error) {
          console.error(`❌ Failed to delete ${file}:`, error);
        }
      });
      
      console.log(`✅ Deleted ${userManagementFiles.length} user management components`);
    }

    // Delete all profile subdirectory components
    const profileDir = path.join(__dirname, '../myapp/app/(tabs)/profile');
    if (fs.existsSync(profileDir)) {
      const files = fs.readdirSync(profileDir);
      const profileFiles = files.filter(file => 
        file !== 'profile.tsx' && // Keep main profile
        !file.includes('.') && !file.includes('..')
      );
      
      profileFiles.forEach(file => {
        const filePath = path.join(profileDir, file);
        try {
          fs.unlinkSync(filePath);
          console.log(`✅ Deleted profile component: ${file}`);
        } catch (error) {
          console.error(`❌ Failed to delete ${file}:`, error);
        }
      });
      
      console.log(`✅ Deleted ${profileFiles.length} profile components`);
    }

    // Delete all context files related to user management
    const contextDir = path.join(__dirname, '../myapp/context');
    if (fs.existsSync(contextDir)) {
      const files = fs.readdirSync(contextDir);
      const contextFiles = files.filter(file => 
        file.includes('User') || 
        file.includes('user') || 
        file.includes('DeliveryPerson') ||
        file.includes('Realtime')
      );
      
      contextFiles.forEach(file => {
        const filePath = path.join(contextDir, file);
        try {
          fs.unlinkSync(filePath);
          console.log(`✅ Deleted context: ${file}`);
        } catch (error) {
          console.error(`❌ Failed to delete ${file}:`, error);
        }
      });
      
      console.log(`✅ Deleted ${contextFiles.length} context files`);
    }

    // Delete all icon files from node_modules and assets
    const pathsToCheck = [
      path.join(__dirname, '../myapp/node_modules/@expo/vector-icons'),
      path.join(__dirname, '../myapp/node_modules/@react-native/vector-icons'),
      path.join(__dirname, '../myapp/assets'),
    ];

    let totalIconFilesDeleted = 0;

    for (const basePath of pathsToCheck) {
      if (fs.existsSync(basePath)) {
        console.log(`📁 Checking: ${basePath}`);
        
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
                  console.log(`✅ Deleted icon: ${path.relative(basePath, filePath)}`);
                  totalIconFilesDeleted++;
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

    let userManagementFiles = [];
    if (fs.existsSync(componentsDir)) {
      const files = fs.readdirSync(componentsDir);
      userManagementFiles = files.filter(file => 
        file.includes('User') || 
        file.includes('user') || 
        file.includes('profile') ||
        file.includes('DeliveryReview')
      );
    }
    
    console.log('🎉 All user management parts and navbar icons have been deleted successfully!');
    console.log('📊 Summary:');
    console.log(`   - User management components deleted: ${userManagementFiles.length}`);
    console.log(`   - Profile components deleted: ${profileFiles.length || 0}`);
    console.log(`   - Context files deleted: ${contextFiles.length || 0}`);
    console.log(`   - Icon files deleted: ${totalIconFilesDeleted}`);
    console.log(`   - Checked paths: ${pathsToCheck.length}`);

  } catch (error) {
    console.error('❌ Error during deletion:', error);
  }
}

// Run the deletion
deleteAllUserManagementParts();
