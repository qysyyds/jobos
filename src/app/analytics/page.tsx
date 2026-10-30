import Link from "next/link";
import { ChartNoAxesCombined, ArrowUpRight } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
export default function Page(){return <><PageHeading eyebrow="Your workspace" title="Analytics" description="Turn your application history into a clearer search strategy."/><Card className="grid min-h-96 place-items-center text-center"><div className="max-w-md"><span className="mx-auto mb-6 grid size-14 place-items-center rounded-2xl bg-teal-50 text-primary"><ChartNoAxesCombined size={24}/></span><h2 className="text-xl font-semibold">Your progress will tell a story.</h2><p className="my-4 text-sm leading-6 text-muted-foreground">Application volume, response rates, and stage conversion will appear once you have real application data.</p><Button asChild variant="outline"><Link href="/discover">Explore sample jobs <ArrowUpRight size={15}/></Link></Button><p className="mt-5 text-xs text-muted-foreground">V1 foundation · Not connected yet</p></div></Card></>;}
