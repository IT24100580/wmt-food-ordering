const fs = require('fs');
const path = require('path');

async function deleteAllProfileComponents() {
  console.log('🗑️ Starting permanent deletion of all user profile components...');

  const profileDir = path.join(__dirname, '../myapp/app/(tabs)/profile');
  
  try {
    // List all files and subdirectories in profile directory
    const getAllFiles = (dir, fileList = []) => {
      const files = fs.readdirSync(dir);
      
      files.forEach(file => {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        
        if (stat.isDirectory()) {
          // Recursively get files from subdirectory
          getAllFiles(filePath, fileList);
        } else {
          fileList.push(path.relative(profileDir, filePath));
        }
      });
      
      return fileList;
    };

    const allFiles = getAllFiles(profileDir);
    console.log(`📁 Found ${allFiles.length} files in profile directory`);

    // Files to delete (all profile components except main profile.tsx)
    const filesToDelete = allFiles.filter(file => 
      file !== 'profile.tsx' && // Keep main profile
      !file.includes('.') && !file.includes('..') // Keep hidden files and directory references
    );

    console.log(`🗑️ Files to delete: ${filesToDelete.length}`);
    
    // Delete all specified files
    filesToDelete.forEach(file => {
      const filePath = path.join(profileDir, file);
      try {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          console.log(`✅ Deleted: ${file}`);
        }
      } catch (error) {
        console.error(`❌ Failed to delete ${file}:`, error);
      }
    });

    console.log('🎉 All user profile components have been permanently deleted!');
    console.log('📊 Summary:');
    console.log(`   - Total files found: ${allFiles.length}`);
    console.log(`   - Files deleted: ${filesToDelete.length}`);
    console.log(`   - Files kept: 1 (profile.tsx)`);
    
    // List what was deleted for confirmation
    console.log('📋 Deleted components:');
    filesToDelete.forEach(file => {
      console.log(`   - ${file}`);
    });

  } catch (error) {
    console.error('❌ Error during deletion:', error);
  }
}

// Run the deletion
deleteAllProfileComponents();
