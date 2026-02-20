'use client';

import { useEffect } from 'react';
import { Card, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useQaSimulation } from '@/lib/hooks/use-qa-simulation';

interface QaTestingTabProps {
  tenantId: string;
}

export function QaTestingTab({ tenantId }: QaTestingTabProps) {
  const { runSimulation, loadScenarios, isRunning, error, result, scenarios } = useQaSimulation();

  useEffect(() => {
    loadScenarios();
  }, [loadScenarios]);

  const handleRunAll = async () => {
    await runSimulation(tenantId);
  };

  const handleRunSelected = async (scenarioId: string) => {
    await runSimulation(tenantId, [scenarioId]);
  };

  return (
    <div className="space-y-6">
      {/* Controls */}
      <Card>
        <div className="flex items-center justify-between">
          <CardTitle>QA Call Simulation</CardTitle>
          <Button variant="primary" onClick={handleRunAll} disabled={isRunning}>
            {isRunning ? 'Running Simulation...' : 'Run All Scenarios'}
          </Button>
        </div>
        <p className="mt-2 text-sm text-gray-500">
          Simulate customer calls against the tenant&apos;s AI configuration to verify intent detection and response quality.
        </p>
      </Card>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* Results */}
      {result && (
        <Card>
          <CardTitle>Simulation Results</CardTitle>
          <div className="mt-4 grid grid-cols-4 gap-4">
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <p className="text-2xl font-bold text-gray-900">
                {result.overallPassRate.toFixed(0)}%
              </p>
              <p className="text-xs text-gray-500">Pass Rate</p>
            </div>
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <p className="text-2xl font-bold text-gray-900">
                {(result.averageConfidence * 100).toFixed(0)}%
              </p>
              <p className="text-xs text-gray-500">Avg Confidence</p>
            </div>
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <p className="text-2xl font-bold text-gray-900">
                {result.scenarios.filter((s) => s.passed).length}/{result.scenarios.length}
              </p>
              <p className="text-xs text-gray-500">Passed</p>
            </div>
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <Badge variant={result.meetsThreshold ? 'success' : 'danger'} className="text-lg">
                {result.meetsThreshold ? 'PASS' : 'FAIL'}
              </Badge>
              <p className="text-xs text-gray-500 mt-1">Threshold: {result.threshold}%</p>
            </div>
          </div>

          <div className="mt-6">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 px-3 text-sm font-medium text-gray-500">Scenario</th>
                  <th className="text-left py-2 px-3 text-sm font-medium text-gray-500">Intent</th>
                  <th className="text-left py-2 px-3 text-sm font-medium text-gray-500">Sentiment</th>
                  <th className="text-right py-2 px-3 text-sm font-medium text-gray-500">Confidence</th>
                  <th className="text-right py-2 px-3 text-sm font-medium text-gray-500">Time</th>
                  <th className="text-center py-2 px-3 text-sm font-medium text-gray-500">Result</th>
                </tr>
              </thead>
              <tbody>
                {result.scenarios.map((scenario) => (
                  <tr key={scenario.scenarioId} className="border-b border-gray-100">
                    <td className="py-2 px-3 text-sm font-medium text-gray-900">
                      {scenario.scenarioName}
                    </td>
                    <td className="py-2 px-3 text-sm">
                      <span className={scenario.intentAnalysis.match ? 'text-green-600' : 'text-red-600'}>
                        {scenario.intentAnalysis.detected}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-sm">
                      <span className={scenario.sentimentAnalysis.match ? 'text-green-600' : 'text-red-600'}>
                        {scenario.sentimentAnalysis.detected}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-sm text-right">
                      {(scenario.overallConfidence * 100).toFixed(0)}%
                    </td>
                    <td className="py-2 px-3 text-sm text-right text-gray-500">
                      {scenario.processingTimeMs.toFixed(0)}ms
                    </td>
                    <td className="py-2 px-3 text-center">
                      <Badge variant={scenario.passed ? 'success' : 'danger'}>
                        {scenario.passed ? 'Pass' : 'Fail'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-4 text-xs text-gray-400">
            Tested at {new Date(result.timestamp).toLocaleString()}
          </p>
        </Card>
      )}

      {/* Available Scenarios */}
      {!result && scenarios.length > 0 && (
        <Card>
          <CardTitle>Available Scenarios ({scenarios.length})</CardTitle>
          <div className="mt-4 space-y-2">
            {scenarios.map((scenario) => (
              <div
                key={scenario.id}
                className="flex items-center justify-between p-3 border border-gray-200 rounded-lg"
              >
                <div>
                  <p className="font-medium text-sm text-gray-900">{scenario.name}</p>
                  <p className="text-xs text-gray-500">
                    Expected: {scenario.expectedIntent} / {scenario.expectedSentiment}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleRunSelected(scenario.id)}
                  disabled={isRunning}
                >
                  Run
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
