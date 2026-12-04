import axios from 'axios';
import { Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function AiBusinessInsightWidget() {
    const [insight, setInsight] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const fetchInsight = useCallback(async (forceRefresh = false) => {
        setLoading(true);
        try {
            const url = forceRefresh
                ? '/api/ai/business-insight?refresh=1'
                : '/api/ai/business-insight';
            const res = await axios.get(url);
            setInsight(res.data.insight);
        } catch (error) {
            console.error('Failed to fetch AI insight', error);
            setInsight('Gagal memuat ringkasan AI Copilot saat ini. Klik muat ulang untuk mencoba lagi.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void fetchInsight();
    }, [fetchInsight]);

    return (
        <Card className="border-primary/20 bg-card shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        {loading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <Sparkles className="h-4 w-4" />
                        )}
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <CardTitle className="text-sm font-bold text-foreground">
                                AI Business Insight
                            </CardTitle>
                            <Badge variant="secondary" className="text-xs font-medium text-primary">
                                AI Copilot
                            </Badge>
                        </div>
                    </div>
                </div>

                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={loading}
                    onClick={() => void fetchInsight(true)}
                    title="Muat ulang insight AI"
                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                </Button>
            </CardHeader>

            <CardContent className="pt-1">
                {loading ? (
                    <div className="space-y-2 py-1">
                        <div className="h-3 w-full animate-pulse rounded bg-muted" />
                        <div className="h-3 w-5/6 animate-pulse rounded bg-muted" />
                        <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
                    </div>
                ) : (
                    <p className="text-sm leading-relaxed text-muted-foreground">{insight}</p>
                )}
            </CardContent>
        </Card>
    );
}
