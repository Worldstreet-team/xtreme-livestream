"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Field, PageTitle, SavedMark } from "@/components/app/creator/creator-ui";
import { CATEGORIES } from "@/lib/categories";
import { readLastDetails, saveLastDetails } from "@/lib/go-live-prefs";
import { useAuth } from "@/lib/auth-context";

/**
 * Settings (Figma 10, 20): the stream draft — the title, category and tags the Studio opens with next time. Kept in
 * this browser with the setup the Studio saves on going live (lib/go-live-prefs); it reaches the API only when you
 * go live, in the same POST /api/streams body as always.
 */
export default function CreatorSettingsPage() {
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState("");
  const [saved, setSaved] = useState(false);
  const loaded = useRef(false);
  const listId = useId();

  useEffect(() => {
    const t = setTimeout(() => {
      const d = readLastDetails();
      setTitle(d?.title ?? "");
      setCategory(d?.category ?? "");
      setTags((d?.tags ?? []).join(", "));
      loaded.current = true;
    }, 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => {
      const list = tags
        .split(",")
        .map((x) => x.trim().slice(0, 30))
        .filter(Boolean)
        .slice(0, 10);
      saveLastDetails({ title, category: category.trim() || "Just Chatting", tags: list });
      setSaved(true);
    }, 500);
    const off = setTimeout(() => setSaved(false), 2300);
    return () => {
      clearTimeout(t);
      clearTimeout(off);
    };
  }, [title, category, tags]);

  return (
    <div>
      <PageTitle title="Settings" action={<SavedMark show={saved} />} />
      <h2 className="mt-[34px] text-xl font-semibold text-foreground">Stream draft</h2>
      <p className="mt-4 text-sm font-medium text-muted-foreground">{user ? `${user.displayName || user.username} · Draft` : "Draft"}</p>
      <div className="mt-7 flex max-w-[672px] flex-col gap-[14px]">
        <Field label="Stream title" value={title} onChange={setTitle} maxLength={100} placeholder="What's the stream about?" />
        <div>
          <Field label="Category" value={category} onChange={setCategory} maxLength={48} placeholder="Just Chatting" list={listId} />
          {/* Suggestions from the category list; the API takes the name as typed. */}
          <datalist id={listId}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <Field label="Tags" value={tags} onChange={setTags} placeholder="football, replay" hint="Up to 10, separated by commas." />
      </div>
      <p className="mt-6 max-w-[672px] text-xs leading-[17px] font-medium text-muted-foreground">
        Viewers see the title, category and tags once you go live. The draft and your device settings stay private.
      </p>
    </div>
  );
}
