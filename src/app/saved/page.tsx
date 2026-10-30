import Link from "next/link";
import { Bookmark, ArrowUpRight } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
export default function Page(){return <><PageHeading eyebrow="Your workspace" title="Saved" description="A thoughtful shortlist of opportunities worth your time."/><Card className="grid min-h-96 place-items-center text-center"><div className="max-w-md"><span className="mx-auto mb-6 grid size-14 place-items-center rounded-2xl bg-teal-50 text-primary"><Bookmark size={24}/></span><h2 className="text-xl font-semibold">Your shortlist starts here.</h2><p className="my-4 text-sm leading-6 text-muted-foreground">Saved jobs and folder organization will be connected in the next milestone.</p><Button asChild variant="outline"><Link href="/discover">Explore sample jobs <ArrowUpRight size={15}/></Link></Button><p className="mt-5 text-xs text-muted-foreground">V1 foundation · Not connected yet</p></div></Card></>;}
