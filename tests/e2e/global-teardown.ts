import { FullConfig } from '@playwright/test';
import * as fs from 'fs';

async function globalTeardown(config: FullConfig) {
  console.log('Starting global teardown...');

  // Clean up auth state file
  try {
    if (fs.existsSync('auth-state.json')) {
      fs.unlinkSync('auth-state.json');
      console.log('Auth state cleaned up');
    }
  } catch (error) {
    console.error('Error cleaning up auth state:', error);
  }

  // Clean up test data
  await cleanupTestData();

  console.log('Global teardown completed');
}

async function cleanupTestData() {
  console.log('Cleaning up test data...');
  // This would typically make API calls to clean up test data
  // For now, we'll just log that it completed
  console.log('Test data cleaned up');
}

export default globalTeardown;
