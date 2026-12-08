---
layout: post
title: "Penetration Testing 101: Writing a Report That Gets Things Fixed"
date: 2026-12-08 17:25:00 +0530
tags: [Cybersecurity, Penetration Testing 101, Penetration Testing, Vulnerability Management, Fundamentals]
description: "How a penetration test report turns findings into fixes: an executive summary for decision-makers, technical findings an engineer can reproduce and resolve, severity versus risk (and what a CVSS score does and does not say), root causes, limitations, and retesting."
excerpt: "How a penetration test report turns findings into fixes: an executive summary for decision-makers, technical findings an engineer can reproduce and resolve, severity versus risk (and what a CVSS score does and does not say), root causes, limitations, and retesting."
series: pen-testing-101
---

*Previously in this series: [Penetration Testing 101: Testing a Web Application](/blog/2026/12/08/pen-testing-101-testing-web-applications/), on the classes of weakness testers look for in a web application, and why neither a scanner nor the OWASP Top 10 is a complete test.*

A penetration test ends with a document. Everything the testers did, in every phase covered in this series, reaches the client through that report, and the report decides whether anything gets fixed.

This last post covers how a report is organized for its two audiences, what one finding needs, why a severity score is not the same as risk, why root causes matter more than symptoms, and how a report states its own limits.

> [!WARNING]
> Only test systems you own or have written permission to test. The example below uses a header check on your own site.

## The Report Is the Product

The reporting chapter of the [OWASP Web Security Testing Guide](https://wstg.owasp.org/v4.2/5-Reporting/) (WSTG) opens with: "Performing the technical side of the assessment is only half of the overall assessment process." A little later it is blunter: "The quality of the technical testing is completely irrelevant if the client can't understand your findings."

NIST's [SP 800-115](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-115.pdf) (§8.1) puts the value in what happens next: "a security test is much more valuable if it also results in a mitigation strategy being developed and implemented."

There is no single required format. The WSTG says its own structure "provides only suggestions about one possible approach to reporting". What follows draws on the WSTG, NIST and the Penetration Testing Execution Standard (PTES), a community standard.

## Two Audiences, Two Parts

PTES's [Reporting](https://web.archive.org/web/20261020192908/http://www.pentest-standard.org/index.php/Reporting) section (read from an Internet Archive copy) says: "The report is broken down into two (2) major sections": an Executive Summary and a Technical Report. NIST makes the same point more generally: "Because a report may have multiple audiences, multiple report formats may be required" (§8.2).

**The executive summary** is for the people who decide on budgets and priorities. The WSTG lists what it gives them: the business need behind the test, the key findings in a business context, and strategic recommendations, with the advice "Focus on the business impact and leave out technical details for now." PTES adds an "Overall Posture", a "Risk Ranking/Profile" and a "Strategic Roadmap", which is "a prioritized plan for remediation".

**The technical part** is for the people who fix things. The WSTG says it "should include all the necessary information to understand the vulnerability, replicate it, and resolve it."

## Anatomy of a Finding

The WSTG suggests these fields for each finding:

- A reference ID, for cross-references.
- A title.
- The likelihood or exploitability.
- The impact.
- A risk rating. Suggested values are "Informational, Low, Medium, High, and Critical", with the advice to "Ensure that you detail the values you decide to use in an appendix".
- A description.
- Remediation steps.
- References.

Three rules go with them. "Any possibly-sensitive data should be masked", such as passwords or personal information. "Always ensure that your descriptions provide enough information for the engineer reading this report to take action based on it." And every finding has to be real. The WSTG's introduction warns that "Reporting an incorrect security finding can often undermine the valid message of the rest of a security report", and NIST lists among the goals of analysis "to identify false positives" (§7.3).

That is why "include the raw scanner output as the findings" is a mistake. Scanners "can have a high false positive error rate" (SP 800-115 §4.3). Confirm each finding and explain it in the report's own words. Raw tool output goes in an appendix, if at all, and the WSTG says to "clean the output and not just dump it."

## Severity Is Not Risk: Reading a CVSS Score

Many reports give a score from the Common Vulnerability Scoring System (CVSS), maintained by FIRST. It helps to know what that score measures. The [CVSS v4.0 Specification](https://www.first.org/cvss/v4.0/specification-document) says its outputs include "numerical scores indicating the severity of a vulnerability relative to other vulnerabilities." It has four metric groups: Base, Threat, Environmental and Supplemental.

The [CVSS v4.0 User Guide](https://www.first.org/cvss/v4.0/user-guide) is explicit about the limit: "CVSS Base (CVSS-B) scores are designed to measure the severity of a vulnerability and should not be used alone to assess risk." The specification adds that business factors such as regulatory requirements or reputational impact "are outside the scope of CVSS."

So "the CVSS score is the risk" is wrong. A CVSS base score rates how severe a flaw is in general. Risk to a particular organization also depends on where the system sits, what it holds, and whether the flaw is being exploited. CVSS's Threat and Environmental metrics capture part of that.

Two practical rules follow from the specification:

- **Label the score.** CVSS-B, CVSS-BT, CVSS-BE and CVSS-BTE say which metric groups were used, and "This nomenclature should be used wherever a numerical CVSS value is displayed or communicated."
- **Show the vector.** FIRST "requires as a condition of use" that anyone who publishes CVSS data provides "both the score and the vector string so others can understand how the score was derived."

The specification also maps scores to the words None, Low, Medium, High and Critical, though using them is optional: "there is no requirement to include them".

A scanner's rating is not the final word either. NIST: "Assessors should determine the appropriate risk level for each vulnerability and not simply accept the risk levels assigned by vulnerability scanners" (§4.3). And not every report needs CVSS at all; the WSTG notes that sometimes it is required, and sometimes it "just adds complexity to the report".

## Fix the Cause, Not Just the Symptom

NIST asks for a recommendation per finding, based on why it happened: "Mitigation recommendations, including the outcome of the root cause analysis, should be developed for each finding" (§8.1). Those recommendations can be technical, such as "applying a particular patch", or not, such as "updating the patch management process".

PTES makes the same distinction under "Overall Posture". Its example of a systemic issue is "Lacking Effective Patch Management Process"; a symptomatic one is a single missing patch on a single host. Fixing the host closes one finding. Fixing the process also prevents the ones that would have followed.

The fixes also need an order and an owner. PTES's roadmap "should include a prioritized plan for remediation of the insecure items found and should be weighed against the business objectives/ level of potential impact." NIST says internal reports "should include test methodology, test results, analysis, and POA&M" (§8.2), a plan of action and milestones. NIST's control catalog, [SP 800-53 Rev. 5](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-53r5.pdf), sets the same expectation in control RA-5: "Remediate legitimate vulnerabilities [Assignment: organization-defined response times] in accordance with an organizational assessment of risk".

## Scope, Limits and "Point in Time"

A report says what was tested and what wasn't. The WSTG's structure has a section for the scope and one for limitations, listing examples such as "Out-of-bounds areas in relation to testing", "Lack of time" and "Lack of access or credentials".

Its sample disclaimer, which the WSTG marks as "for illustrative purposes only" and says "does not constitute legal advice", puts the main limit plainly: "This test is a 'point in time' assessment", and "There is no guarantee that all possible security issues have been identified". NIST agrees: "an assessment provides a snapshot of security at a given point in time" (§6.2).

So "a clean pen test means the system is secure" is wrong. A report with few findings means the testers found little within the agreed scope, time and access, on the days they tested. It is not a guarantee: systems change, and new vulnerabilities are found. The WSTG warns that a superficial review "will instill a false sense of confidence that can be as dangerous as not having done a security review in the first place."

The report itself needs protecting. It is a map of the organization's weaknesses. The WSTG says "it's advisable to secure the report and encrypt it", and SP 800-115 Appendix B says test results "identify vulnerabilities that an adversary can exploit, and should be considered sensitive."

## Retest to Close the Loop

A fix is confirmed by repeating the test that found the problem. SP 800-115 §8.3: "the test team will be able to verify its implementation only if a mirror copy of the original test is performed." For a retest, the WSTG suggests a summary that shows "the updated status of previously identified vulnerabilities".

## Example: One Finding, Two Audiences

The previous post's header check can turn into a written finding. Suppose the response headers of your own site's home page, viewed over HTTPS, did not include `Strict-Transport-Security`. A finding for it could read:

```text
ID:           WEB-01 (placeholder numbering)
Title:        HSTS header not set on the main site
Asset:        www.example.com
Description:  The site does not tell browsers to use
              HTTPS only, so a browser may still try a
              plain HTTP connection first.
Observed:     The response headers of the home page,
              viewed over HTTPS, did not include
              Strict-Transport-Security.
Likelihood:   (in words, with the reasons)
Impact:       (in words, with the reasons)
Rating:       (on the scale defined in the appendix)
Remediation:  Add the header with a suitable max-age.
              If includeSubDomains is used, first
              confirm every subdomain serves HTTPS.
Root cause:   No standard header configuration for
              new sites.
References:   WSTG 4.2.7; RFC 6797
Retest:       Open
```

The rating is left as a placeholder on purpose. Whether this is Low or something else depends on the site, and a CVSS number, if one is given, has to come with its vector and its CVSS-B, BT, BE or BTE label. The references are the WSTG's [HSTS test](https://wstg.owasp.org/v4.2/4-Web_Application_Security_Testing/02-Configuration_and_Deployment_Management_Testing/07-Test_HTTP_Strict_Transport_Security) and [RFC 6797](https://www.rfc-editor.org/rfc/rfc6797.html), which defines the header.

The same finding in the executive summary loses the header name and keeps the business point: "The main website does not yet instruct browsers to always use a secure connection. A standard configuration for all new sites would close this gap for the current site and prevent it on future ones."

## What to Take Away

```text
- The report is how a test's value reaches the client.
- Two audiences: an executive summary in business terms,
  and findings an engineer can reproduce and fix.
- Each finding is confirmed, masked where sensitive, and
  explained, not pasted from a tool.
- A CVSS base score measures severity, not risk; label
  it and show its vector.
- Fix root causes, prioritize, and retest the same way.
- A clean report is a point-in-time result, not a
  guarantee.
```

**Go deeper** (part of a paid plan): the [Vulnerability management and penetration testing](https://quiz.cswithvarun.com/#/cyber-security/vulnerability-management) topic covers CVSS and what a report should contain. For prioritizing by exploitability rather than by score alone, see [Continuous Threat Exposure Management (CTEM): Prioritizing Exploitability Over CVSS](/blog/2026/12/03/continuous-threat-exposure-management-ctem/).

**Next:** this is the last post in Penetration Testing 101. The series box above lists all five posts, to go back over any of them.
