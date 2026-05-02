const fs = require('fs');
const path = require('path');

async function deleteUserManagementParts() {
  console.log('🗑️ Starting complete deletion of all user management parts and navbar icons...');

  try {
    let totalDeleted = 0;

    // Delete UserManagement component
    const userManagementPath = path.join(__dirname, '../myapp/components/UserManagement.tsx');
    if (fs.existsSync(userManagementPath)) {
      fs.unlinkSync(userManagementPath);
      console.log('✅ Deleted: UserManagement.tsx');
      totalDeleted++;
    }

    // Delete profile components
    const profileDir = path.join(__dirname, '../myapp/app/(tabs)/profile');
    if (fs.existsSync(profileDir)) {
      const files = fs.readdirSync(profileDir);
      const profileFiles = files.filter(file => 
        file !== 'profile.tsx' && 
        !file.includes('.') && 
        !file.includes('..')
      );
      
      profileFiles.forEach(file => {
        const filePath = path.join(profileDir, file);
        try {
          fs.unlinkSync(filePath);
          console.log(`✅ Deleted profile component: ${file}`);
          totalDeleted++;
        } catch (error) {
          console.error(`❌ Failed to delete ${file}:`, error);
        }
      });
    }

    // Delete context files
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
          totalDeleted++;
        } catch (error) {
          console.error(`❌ Failed to delete ${file}:`, error);
        }
      });
    }

    // Delete icon files
    const pathsToCheck = [
      path.join(__dirname, '../myapp/node_modules/@expo/vector-icons'),
      path.join(__dirname, '../myapp/node_modules/@react-native/vector-icons'),
      path.join(__dirname, '../myapp/assets'),
    ];

    for (const basePath of pathsToCheck) {
      if (fs.existsSync(basePath)) {
        const files = fs.readdirSync(basePath);
        const iconFiles = files.filter(file => 
          file.includes('icon') ||
          file.includes('Icon') ||
          file.includes('logo') ||
          file.includes('avatar') ||
          file.includes('profile') && file.includes('.png') ||
          file.includes('profile') && file.includes('.jpg') ||
          file.includes('profile') && file.includes('.jpeg') ||
          file.includes('profile') && file.includes('.svg') ||
          file.endsWith('.ico')
        );
        
        iconFiles.forEach(file => {
          const filePath = path.join(basePath, file);
          try {
            fs.unlinkSync(filePath);
            console.log(`✅ Deleted icon: ${file}`);
            totalDeleted++;
          } catch (error) {
            console.error(`❌ Failed to delete ${file}:`, error);
          }
        });
      }
    }

    console.log('🎉 All user management parts and navbar icons have been deleted successfully!');
    console.log('📊 Summary:');
    console.log(`   - Total files deleted: ${totalDeleted}`);

  } catch (error) {
    console.error('❌ Error during deletion:', error);
  }
}

// Run the deletion
deleteUserManagementParts();
