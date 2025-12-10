export const testUsers = {
  admin: {
    username: 'admin',
    email: 'admin@chatmq.test',
    password: 'admin123',
  },
  user1: {
    username: 'testuser',
    email: 'testuser@chatmq.test',
    password: 'testpassword',
  },
  user2: {
    username: 'testuser2',
    email: 'testuser2@chatmq.test',
    password: 'testpassword2',
  },
};

export const testConversations = [
  {
    name: 'Test Conversation 1',
    participants: ['testuser', 'testuser2'],
  },
  {
    name: 'Test Conversation 2',
    participants: ['testuser'],
  },
];

export const testMessages = [
  {
    content: 'Hello, this is a test message',
    sender: 'testuser',
  },
  {
    content: 'This is a reply',
    sender: 'testuser2',
  },
];
