/**
 * Chat page - shows when no conversation is selected
 */
export default function ChatPage() {
  return (
    <div className="flex items-center justify-center h-full bg-gray-50">
      <div className="text-center">
        <h2 className="text-2xl font-semibold text-gray-800 mb-2">
          Welcome to ChatMQ
        </h2>
        <p className="text-gray-600">
          Select a conversation from the sidebar or create a new one to get started
        </p>
      </div>
    </div>
  );
}
