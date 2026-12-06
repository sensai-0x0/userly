# Output assurance
```python
def assure(output):
    checks = [parse, schema, invariants, permissions, provenance, domain_checks]
    results = run_required_checks(checks, output)
    if critical_failure(results): return blocked(results)
    review = independent_checker.evaluate(output, rubric, permitted_evidence)
    return combine_without_hiding_failures(results, review)
```
Check IDs, hashes, timestamps, scope, evidence sufficiency, privacy, domain rules and claim status. Independent checker is read-only with respect to maker artifacts and cannot approve promotions. Model review is not ground truth. Store criterion, severity, evidence, correction and evaluator version. Capture real outcomes separately when available. Missing mandatory checks block verification. All model outputs entering the workflow use the envelope; intermediate tool responses are untrusted inputs. No claim of intercepting external model outputs outside the runtime.
