import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { ThemeButton } from "@/components/theme-button";
import { api, auth, endLogin, hasLogin } from "@/lib/api";

const problems = {
  refused: ["This account is not on the team list", "Use your team account, or ask someone with the PMMC account to add you."],
  failed: ["Couldn't log in", "Try again. If it keeps happening, tell whoever looks after the site."],
  clock: ["This computer's clock is wrong", "Set it to automatic, then try again."],
  server: ["The server's clock is wrong", "Tell whoever looks after the site."],
  away: ["Can't reach the site", "Reload the page in a minute."],
};

function logIn() {
  // Always shows the list of accounts, so a wrong one can be changed.
  auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: location.origin, queryParams: { prompt: "select_account" } },
  });
}

export default function Login() {
  const navigate = useNavigate();
  const [problem, setProblem] = useState<keyof typeof problems>();

  useEffect(() => {
    async function check() {
      sessionStorage.removeItem("person"); // whoever logs in now may be someone else
      const { error } = await auth.initialize();
      if (error) {
        history.replaceState(null, "", "/login"); // so a reload doesn't say it again
        return setProblem("failed");
      }
      if (!hasLogin()) return;
      try {
        const answer = await api("/me");
        if (answer.ok) {
          sessionStorage.person = JSON.stringify(await answer.json()); // the first page needs not ask again
          return navigate("/", { replace: true });
        }
        if (answer.status !== 401 && answer.status !== 403) return setProblem("away");
        const { detail } = await answer.json();
        const wrong = Math.abs(Date.parse(answer.headers.get("Date") ?? "") - Date.now()) > 5 * 60_000;
        setProblem(answer.status === 403 ? "refused" : detail === problems.server[0] ? "server" : wrong ? "clock" : "failed");
        await endLogin();
      } catch {
        setProblem("away"); // the login stays
      }
    }
    check();
  }, [navigate]);

  return (
    <div className="flex min-h-svh flex-col text-(--tx)">
      <ThemeButton className="press m-4 grid size-11 place-items-center self-end rounded-full text-(--tx2)" />
      <main className="grid flex-1 place-items-center px-4 pb-20">
        <div className="panel flex w-full max-w-[420px] flex-col gap-10 px-8 pt-12 pb-8 text-center">
          <h1>
            <img src="/logo-black.webp" alt="Photography and Movie Making Club" width={272} height={104} className="mx-auto dark:hidden" />
            <img src="/logo-white.webp" alt="Photography and Movie Making Club" width={272} height={104} className="mx-auto hidden dark:block" />
          </h1>
          {problem && (
            <div role="alert" className="rounded-[20px] bg-(--warn) px-4 py-3 text-left text-base text-(--warnt)">
              <p className="font-semibold">{problems[problem][0]}</p>
              <p className="mt-1">{problems[problem][1]}</p>
            </div>
          )}
          <button onClick={logIn} className="press-grey flex h-12 items-center justify-center gap-3 rounded-full text-base font-medium">
            <svg aria-hidden width="22" height="22" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            {problem === "refused" ? "Try another account" : "Continue with Google"}
          </button>
        </div>
      </main>
    </div>
  );
}
