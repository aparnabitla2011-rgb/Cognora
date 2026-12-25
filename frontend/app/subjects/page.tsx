"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type Topic } from "@/lib/api";
import { PageHeading } from "@/components/FeaturePage";
export default function SubjectsPage(){const [topics,setTopics]=useState<Topic[]>([]);useEffect(()=>{api.topics().then(setTopics).catch(()=>setTopics([]));},[]);const tones=["blue","lilac","mint","peach"];const icons=["⌘","⌁","▤","◎"];return <><PageHeading eyebrow="EXPLORE & DISCOVER" title="Explore subjects" description="Choose a subject to browse its subtopics, learn concepts and test your understanding."/><div className="cc-catalog-grid">{topics.map((t,i)=><Link href={`/subjects/${t.id}`} className={`cc-catalog-card ${tones[i%4]}`} key={t.id}><span>{icons[i%4]}</span><h2>{t.name}</h2><p>{t.description}</p><b>Explore subject →</b></Link>)}</div><section className="cc-card cc-callout"><span>🧭</span><div><h2>Not sure where to begin?</h2><p>Start with a topic you are currently studying, then explore its smaller concepts one at a time.</p></div><Link href="/mixed-practice" className="cc-primary-button">Try mixed practice →</Link></section></>}
