import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockRequireSpeakingAuth = vi.fn();
vi.mock("@/lib/speaking/auth", () => ({
  requireSpeakingAuth: () => mockRequireSpeakingAuth(),
}));

import { PUT as putSession } from "@/app/api/speaking/session/route";
import { PUT as putAssessment } from "@/app/api/speaking/assessment/route";
import { POST as postIdea } from "@/app/api/speaking/ideas/route";
import { PUT as putPublications } from "@/app/api/speaking/publications/route";
import { PUT as putBlueprint } from "@/app/api/speaking/blueprint/route";
import { GET as getUpload } from "@/app/api/speaking/upload/route";

describe("Speaking Ledger API Auth & Persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks unauthenticated writes to session, assessment, and idea bank routes", async () => {
    mockRequireSpeakingAuth.mockResolvedValue({
      supabase: null,
      unauthorized: true,
    });

    const sessionRes = await putSession(
      new NextRequest("http://localhost/api/speaking/session", {
        method: "PUT",
        body: JSON.stringify({ dayNumber: 1, premPoint: "Test" }),
      })
    );
    expect(sessionRes.status).toBe(401);

    const assessmentRes = await putAssessment(
      new NextRequest("http://localhost/api/speaking/assessment", {
        method: "PUT",
        body: JSON.stringify({
          dayNumber: 1,
          clarity: 4,
          structure: 4,
          confidence: 4,
          voice: 4,
          storytelling: 4,
          connection: 4,
          originality: 4,
        }),
      })
    );
    expect(assessmentRes.status).toBe(401);

    const ideaRes = await postIdea(
      new NextRequest("http://localhost/api/speaking/ideas", {
        method: "POST",
        body: JSON.stringify({ title: "Private spark", category: "observation" }),
      })
    );
    expect(ideaRes.status).toBe(401);
  });

  it("persists daily session and computes scorecard average on authenticated PUT", async () => {
    const upsertCalls: unknown[] = [];
    const mockSupabase = {
      from: (table: string) => ({
        upsert: (payload: unknown) => {
          upsertCalls.push({ table, payload });
          return {
            select: () => ({
              single: async () => ({ data: payload, error: null }),
            }),
          };
        },
      }),
    };

    mockRequireSpeakingAuth.mockResolvedValue({
      supabase: mockSupabase,
      unauthorized: false,
      via: "password_gate",
    });

    const sessionRes = await putSession(
      new NextRequest("http://localhost/api/speaking/session", {
        method: "PUT",
        body: JSON.stringify({
          dayNumber: 1,
          status: "completed",
          premPoint: "I build things to understand them.",
          firstRecordingUrl: "https://youtube.com/watch?v=test",
          firstRecordingMinutes: 4,
        }),
      })
    );
    expect(sessionRes.status).toBe(200);
    expect(upsertCalls[0]).toMatchObject({
      table: "speaking_sessions",
      payload: expect.objectContaining({
        day_number: 1,
        status: "completed",
        prem_point: "I build things to understand them.",
        first_recording_minutes: 4,
      }),
    });

    const assessmentRes = await putAssessment(
      new NextRequest("http://localhost/api/speaking/assessment", {
        method: "PUT",
        body: JSON.stringify({
          dayNumber: 1,
          clarity: 5,
          structure: 4,
          confidence: 4,
          voice: 4,
          storytelling: 5,
          connection: 4,
          originality: 5,
          notes: "Clearer in take two.",
        }),
      })
    );
    expect(assessmentRes.status).toBe(200);
    const json = await assessmentRes.json();
    expect(json.averageScore).toBe(4.43);
  });

  it("validates TikTok URLs and syncs valid video publications directly to site_videos", async () => {
    const insertedVideos: unknown[] = [];
    const upsertedPubs: unknown[] = [];

    const mockSupabase = {
      from: (table: string) => {
        if (table === "site_videos") {
          interface EqChain {
            eq: () => EqChain;
            maybeSingle: () => Promise<{ data: null; error: null }>;
          }
          const makeEqChain = (): EqChain => ({
            eq: makeEqChain,
            maybeSingle: async () => ({ data: null, error: null }),
          });
          return {
            select: () => makeEqChain(),
            insert: (payload: unknown[]) => {
              insertedVideos.push(...payload);
              return {
                select: () => ({
                  single: async () => ({
                    data: { id: "11111111-1111-1111-1111-111111111111" },
                    error: null,
                  }),
                }),
              };
            },
          };
        }
        return {
          upsert: (payload: unknown[]) => {
            upsertedPubs.push(...payload);
            return {
              select: async () => ({ data: payload, error: null }),
            };
          },
        };
      },
    };

    mockRequireSpeakingAuth.mockResolvedValue({
      supabase: mockSupabase,
      unauthorized: false,
      via: "password_gate",
    });

    const badRes = await putPublications(
      new NextRequest("http://localhost/api/speaking/publications", {
        method: "PUT",
        body: JSON.stringify({
          dayNumber: 1,
          publications: [
            {
              platform: "tiktok",
              published: true,
              url: "https://www.tiktok.com/@devvvmichaell",
              videoCategory: "Speaking Challenge",
              syncToVideos: true,
            },
          ],
        }),
      })
    );
    expect(badRes.status).toBe(400);

    const goodRes = await putPublications(
      new NextRequest("http://localhost/api/speaking/publications", {
        method: "PUT",
        body: JSON.stringify({
          dayNumber: 1,
          publications: [
            {
              platform: "tiktok",
              published: true,
              url: "https://www.tiktok.com/@devvvmichaell/video/7412345678901234567",
              videoCategory: "Speaking Challenge",
              syncToVideos: true,
            },
          ],
        }),
      })
    );
    expect(goodRes.status).toBe(200);
    expect(insertedVideos).toHaveLength(1);
    expect(insertedVideos[0]).toMatchObject({
      platform: "tiktok",
      category: "Speaking Challenge",
      speaking_day_number: 1,
      is_published: true,
    });
    expect(upsertedPubs[0]).toMatchObject({
      platform: "tiktok",
      site_video_id: "11111111-1111-1111-1111-111111111111",
    });
  });

  it("rejects javascript: recording URLs on session PUT and arbitrary paths on upload GET", async () => {
    mockRequireSpeakingAuth.mockResolvedValue({
      supabase: { from: vi.fn() },
      unauthorized: false,
      via: "password_gate",
    });

    const badSessionRes = await putSession(
      new NextRequest("http://localhost/api/speaking/session", {
        method: "PUT",
        body: JSON.stringify({
          dayNumber: 1,
          firstRecordingUrl: "javascript:alert(document.cookie)",
        }),
      })
    );
    expect(badSessionRes.status).toBe(400);

    const badPathRes = await getUpload(
      new NextRequest(
        "http://localhost/api/speaking/upload?path=other-folder/secret.txt"
      )
    );
    expect(badPathRes.status).toBe(400);
  });

  it("persists seriesType, sessionGoal, xTakesCount (0..50), multi-slot publications & voice blueprint", async () => {
    const upsertedSessions: unknown[] = [];
    const upsertedPubs: unknown[] = [];
    const upsertedBlueprints: unknown[] = [];
    const insertedVideos: unknown[] = [];

    interface EqChain {
      eq: () => EqChain;
      maybeSingle: () => Promise<{ data: null; error: null }>;
    }
    const makeEqChain = (): EqChain => ({
      eq: makeEqChain,
      maybeSingle: async () => ({ data: null, error: null }),
    });

    const mockSupabase = {
      from: (table: string) => {
        if (table === "speaking_sessions") {
          return {
            upsert: (payload: unknown) => {
              upsertedSessions.push(payload);
              return {
                select: () => ({
                  single: async () => ({ data: payload, error: null }),
                }),
              };
            },
          };
        }
        if (table === "speaking_voice_blueprint") {
          return {
            upsert: (payload: unknown) => {
              upsertedBlueprints.push(payload);
              return {
                select: () => ({
                  single: async () => ({ data: payload, error: null }),
                }),
              };
            },
          };
        }
        if (table === "site_videos") {
          return {
            select: () => makeEqChain(),
            insert: (payload: unknown[]) => {
              insertedVideos.push(...payload);
              return {
                select: () => ({
                  single: async () => ({
                    data: { id: "22222222-2222-2222-2222-222222222222" },
                    error: null,
                  }),
                }),
              };
            },
          };
        }
        return {
          upsert: (payload: unknown[]) => {
            upsertedPubs.push(...payload);
            return {
              select: async () => ({ data: payload, error: null }),
            };
          },
        };
      },
    };

    mockRequireSpeakingAuth.mockResolvedValue({
      supabase: mockSupabase,
      unauthorized: false,
      via: "password_gate",
    });

    const sessionRes = await putSession(
      new NextRequest("http://localhost/api/speaking/session", {
        method: "PUT",
        body: JSON.stringify({
          dayNumber: 5,
          seriesType: "authority",
          sessionGoal: "share_conviction",
          xTakesCount: 38,
          xTakes: [
            {
              id: "t1",
              text: "Systems thinking beats tutorial hopping.",
              url: "https://x.com/michael/status/12345",
              createdAt: "2026-11-30T10:00:00.000Z",
            },
          ],
        }),
      })
    );
    expect(sessionRes.status).toBe(200);
    expect(upsertedSessions[0]).toMatchObject({
      series_type: "authority",
      session_goal: "share_conviction",
      x_takes_count: 38,
    });

    const overLimitRes = await putSession(
      new NextRequest("http://localhost/api/speaking/session", {
        method: "PUT",
        body: JSON.stringify({ dayNumber: 5, xTakesCount: 51 }),
      })
    );
    expect(overLimitRes.status).toBe(400);

    const pubRes = await putPublications(
      new NextRequest("http://localhost/api/speaking/publications", {
        method: "PUT",
        body: JSON.stringify({
          dayNumber: 5,
          publications: [
            {
              platform: "tiktok",
              slotNumber: 2,
              contentKind: "video",
              published: true,
              url: "https://www.tiktok.com/@devvvmichaell/video/7412345678901234599",
              videoCategory: "Speaking Challenge",
              syncToVideos: true,
            },
            {
              platform: "instagram",
              slotNumber: 1,
              contentKind: "carousel",
              published: true,
              url: "https://www.instagram.com/p/C9xyz123abc/",
              videoCategory: "Speaking Challenge",
              syncToVideos: true,
            },
          ],
        }),
      })
    );
    expect(pubRes.status).toBe(200);
    expect(insertedVideos).toHaveLength(2);
    expect(upsertedPubs[0]).toMatchObject({ slot_number: 2, content_kind: "video" });
    expect(upsertedPubs[1]).toMatchObject({ slot_number: 1, content_kind: "carousel" });

    const bpRes = await putBlueprint(
      new NextRequest("http://localhost/api/speaking/blueprint", {
        method: "PUT",
        body: JSON.stringify({
          positioning: "Engineer. Writer. Builder.",
          targetAudience: "Builders",
          primaryPlatforms: ["x", "tiktok"],
          anchorStories: [
            {
              id: "s1",
              title: "Zamir",
              lesson: "Execution beats abstract research.",
              summary: "Built multilingual music AI.",
            },
          ],
        }),
      })
    );
    expect(bpRes.status).toBe(200);
    expect(upsertedBlueprints[0]).toMatchObject({
      id: 1,
      primary_platforms: ["x", "tiktok"],
    });
  });
});
