import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import * as React from "react";
import type { Problem } from "@/db/schema";
import { leetcodeUrl } from "@/lib/leetcode/url";
import type { OverallStats, TopicStat } from "./stats";

export type EmailData = {
  appUrl: string;
  greetingName: string;
  date: string;
  overall: OverallStats;
  topics: TopicStat[];
  revisit: Problem[];
  nextUp: Problem[];
  streak: number;
  blocks: {
    overall: boolean;
    perTopic: boolean;
    revisit: boolean;
    nextUp: boolean;
    streak: boolean;
  };
};

const card: React.CSSProperties = {
  background: "#111114",
  border: "1px solid #1e1e22",
  borderRadius: 8,
  padding: 16,
  marginBottom: 12,
};

function Bar({ pct }: { pct: number }) {
  const width = Math.max(0, Math.min(100, pct));
  return (
    <div
      style={{
        width: "100%",
        height: 6,
        background: "#1e1e22",
        borderRadius: 3,
        overflow: "hidden",
        marginTop: 4,
      }}
    >
      <div
        style={{
          width: `${width}%`,
          height: "100%",
          background: "#22c55e",
        }}
      />
    </div>
  );
}

function problemLink(p: Problem) {
  const url = leetcodeUrl(p.leetcodeSlug);
  if (url)
    return (
      <Link href={url} style={{ color: "#3b82f6" }}>
        {p.question}
      </Link>
    );
  return <span>{p.question}</span>;
}

export function DailyEmail(data: EmailData) {
  const {
    appUrl,
    greetingName,
    date,
    overall,
    topics,
    revisit,
    nextUp,
    streak,
    blocks,
  } = data;

  return (
    <Html>
      <Head />
      <Preview>{`DSA Tracker · ${overall.done}/${overall.total} done`}</Preview>
      <Body
        style={{
          background: "#0a0a0b",
          color: "#ededed",
          fontFamily: "Inter, system-ui, sans-serif",
          padding: 24,
        }}
      >
        <Container style={{ maxWidth: 600, margin: "0 auto" }}>
          <Heading style={{ fontSize: 22, margin: "0 0 4px" }}>
            Good morning, {greetingName} 👋
          </Heading>
          <Text style={{ color: "#7a7a82", margin: 0 }}>{date}</Text>

          {blocks.overall && (
            <Section style={card}>
              <Heading as="h2" style={{ fontSize: 16, margin: "0 0 8px" }}>
                Overall progress
              </Heading>
              <Text style={{ margin: 0 }}>
                <strong style={{ color: "#22c55e", fontSize: 18 }}>
                  {overall.done}
                </strong>{" "}
                / {overall.total} done ({overall.percentDone.toFixed(1)}%)
              </Text>
              <Bar pct={overall.percentDone} />
              <Text style={{ margin: "8px 0 0", color: "#7a7a82", fontSize: 12 }}>
                {overall.inProgress} in progress · {overall.revisit} to revisit ·{" "}
                {overall.notStarted} not started
              </Text>
            </Section>
          )}

          {blocks.streak && (
            <Section style={card}>
              <Heading as="h2" style={{ fontSize: 16, margin: "0 0 4px" }}>
                Streak
              </Heading>
              <Text style={{ margin: 0, fontSize: 22 }}>
                <strong>🔥 {streak}</strong>{" "}
                <span style={{ color: "#7a7a82", fontSize: 14 }}>
                  day{streak === 1 ? "" : "s"}
                </span>
              </Text>
            </Section>
          )}

          {blocks.perTopic && (
            <Section style={card}>
              <Heading as="h2" style={{ fontSize: 16, margin: "0 0 8px" }}>
                Per-topic (weakest first)
              </Heading>
              {topics.slice(0, 10).map((t) => (
                <div key={t.topic} style={{ marginBottom: 8 }}>
                  <Text
                    style={{
                      margin: 0,
                      fontSize: 13,
                      display: "flex",
                      justifyContent: "space-between",
                    }}
                  >
                    <span>{t.topic}</span>
                    <span style={{ color: "#7a7a82" }}>
                      {t.done}/{t.total} ({t.percentDone.toFixed(0)}%)
                    </span>
                  </Text>
                  <Bar pct={t.percentDone} />
                </div>
              ))}
            </Section>
          )}

          {blocks.revisit && revisit.length > 0 && (
            <Section style={card}>
              <Heading as="h2" style={{ fontSize: 16, margin: "0 0 8px" }}>
                Revisit today
              </Heading>
              {revisit.map((p) => (
                <Text key={p.id} style={{ margin: "4px 0", fontSize: 14 }}>
                  · {problemLink(p)}{" "}
                  <span style={{ color: "#7a7a82", fontSize: 12 }}>
                    ({p.topic} · {p.difficulty ?? "—"})
                  </span>
                </Text>
              ))}
            </Section>
          )}

          {blocks.nextUp && nextUp.length > 0 && (
            <Section style={card}>
              <Heading as="h2" style={{ fontSize: 16, margin: "0 0 8px" }}>
                Next up
              </Heading>
              {nextUp.map((p) => (
                <Text key={p.id} style={{ margin: "4px 0", fontSize: 14 }}>
                  · {problemLink(p)}{" "}
                  <span style={{ color: "#7a7a82", fontSize: 12 }}>
                    ({p.topic} · {p.difficulty ?? "—"})
                  </span>
                </Text>
              ))}
            </Section>
          )}

          <Hr style={{ borderColor: "#1e1e22", margin: "16px 0" }} />
          <Text style={{ color: "#7a7a82", fontSize: 12, margin: 0 }}>
            <Link href={appUrl} style={{ color: "#3b82f6" }}>
              Open dashboard
            </Link>{" "}
            ·{" "}
            <Link href={`${appUrl}/settings`} style={{ color: "#3b82f6" }}>
              Manage notifications
            </Link>
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
