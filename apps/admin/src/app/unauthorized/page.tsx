"use client";

export default function UnauthorizedPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-cool">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-error mb-4">403</h1>
        <p className="text-lg text-text-secondary">You do not have permission to access this page.</p>
        <a href="/" className="inline-block mt-6 px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary-light transition-colors">
          Go to Dashboard
        </a>
      </div>
    </div>
  );
}
