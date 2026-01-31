import { useEffect, useState } from "react";
import { getRepoData } from "../../src/shared/repoData";
import Content from "../components/content";
import ChatPageServer from "../components/chatPage";
import type { MetaFunction } from "react-router";

export const meta: MetaFunction = () => {
  return [
    { title: "GitMCP" },
    {
      name: "description",
      content: "Pure client-side Git documentation browser",
    },
  ];
};

interface LoaderData {
  urlType: string;
  owner: string | null;
  repo: string | null;
  url: string;
}

export default function ContentPage() {
  const [loaderData, setLoaderData] = useState<LoaderData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Client-side data fetching for SPA mode
    const url = new URL(window.location.href);
    const host = url.host;
    const pathname = url.pathname;

    const { urlType, owner, repo } = getRepoData({
      requestHost: host,
      requestUrl: pathname,
    });

    setLoaderData({ urlType, owner, repo, url: url.toString() });
    setLoading(false);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!loaderData) {
    return null;
  }

  const { urlType, owner, repo, url } = loaderData;

  if (isChatPage({ owner, repo, url })) {
    return <ChatPageServer owner={owner} repo={repo} />;
  }

  return <Content urlType={urlType} owner={owner} repo={repo} url={url} />;
}

function isChatPage({
  owner,
  repo,
  url,
}: {
  owner: string | null;
  repo: string | null;
  url: string;
}) {
  // is a valid repo
  const isValid = (owner && repo) || (!repo && owner == "docs");
  if (!isValid) {
    return false;
  }
  // is a chat page
  return owner != "chat" && repo != "chat" && url.endsWith("/chat");
}
