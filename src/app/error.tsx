"use client";

export default function ErrorPage() {
  return (
    <main className="login">
      <h1>This page didn&apos;t load</h1>
      <p>Something went wrong on our side. Your saved documents are not affected.</p>
      <button className="button" onClick={() => window.location.reload()}>Reload</button>
    </main>
  );
}
