Return-Path: <release-bot@example.com>
Delivered-To: jane.doe@example.com
Received: from mail.example.com (mail.example.com [198.51.100.14])
	by mx.example.org (Postfix) with ESMTPS id 8F3C21A04B
	for <jane.doe@example.com>; Wed, 02 Dec 2026 09:15:22 +0000 (UTC)
DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed; d=example.com; s=default;
	h=from:to:subject:date:message-id:mime-version:content-type;
	bh=47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=;
	b=dGVzdC1ka2ltLXNpZ25hdHVyZS1leGFtcGxlLTAwMQ==
From: Release Engineering <release-bot@example.com>
To: Jane Doe <jane.doe@example.com>
Cc: Engineering Team <eng@example.com>
Subject: Deployment Summary: v2.4.0 Staging Rollout
Date: Wed, 02 Dec 2026 09:15:18 +0000
Message-ID: <20261202091518.msg-001@mail.example.com>
List-Id: Release Notifications <releases.example.com>
MIME-Version: 1.0
Content-Type: multipart/alternative; boundary="----=_Part_MSG_20261202"

------=_Part_MSG_20261202
Content-Type: text/plain; charset="utf-8"
Content-Transfer-Encoding: 7bit

Hello Jane,

Staging rollout for v2.4.0 completed cleanly at 09:14 UTC.

Summary:
- Build: 2026.12.02-418
- Region: us-west-2
- Health checks: 12/12 passing

Review logs at https://example.com/deployments/2026-12-02.

--
Release Engineering

------=_Part_MSG_20261202
Content-Type: text/html; charset="utf-8"
Content-Transfer-Encoding: quoted-printable

<!DOCTYPE html>
<html lang=3D"en">
<body>
  <h2>Deployment Summary: v2.4.0</h2>
  <p>Hello Jane,</p>
  <p>Staging rollout for <strong>v2.4.0</strong> completed cleanly at 09:14=
 UTC.</p>
  <ul>
    <li>Build: <code>2026.12.02-418</code></li>
    <li>Region: <code>us-west-2</code></li>
    <li>Health checks: 12/12 passing</li>
  </ul>
  <p>Review logs at <a href=3D"https://example.com/deployments/2026-12-02">=
deployment dashboard</a>.</p>
</body>
</html>

------=_Part_MSG_20261202--
