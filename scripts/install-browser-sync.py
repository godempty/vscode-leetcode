#!/usr/bin/env python3

from contextlib import ExitStack
from http.client import HTTPConnection, HTTPException
from pathlib import Path
import json
import os
import socket
import struct
import sys


HOST = "leetnotion_browser_sync"


def install():
    directory = Path.home() / ".mozilla" / "native-messaging-hosts"
    directory.mkdir(parents=True, exist_ok=True)
    manifest = directory / f"{HOST}.json"
    manifest.write_text(
        json.dumps(
            {
                "name": HOST,
                "description": "Leetcode browser sync",
                "path": str(Path(__file__).resolve()),
                "type": "stdio",
                "allowed_extensions": ["browser-sync@leetnotion.local"],
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"Registered {manifest}")


def sync(cookie):
    runtime_dir = Path("/run/user") / str(os.getuid())
    with ExitStack() as stack:
        connections = []
        for path in runtime_dir.glob("leetnotion-browser-*.sock"):
            connection = stack.enter_context(socket.socket(socket.AF_UNIX))
            connection.settimeout(5)
            try:
                connection.connect(str(path))
            except (FileNotFoundError, ConnectionRefusedError):
                connection.close()
                continue
            connections.append(connection)

        if not connections:
            return "Start Sync from Browser in VS Code and try again."
        if len(connections) > 1:
            return "Leave only one VS Code window waiting for browser sync, then try again."

        client = HTTPConnection("localhost")
        client.sock = connections[0]
        client.request("POST", "/sync", body=cookie)
        with client.getresponse() as response:
            if response.status == 204:
                return "Session sent. Return to VS Code to finish signing in."
        return "VS Code could not accept the session. Start sign-in again."


def main():
    if sys.argv[1:] == ["--install"]:
        install()
        return

    stream = sys.stdin.buffer
    try:
        (size,) = struct.unpack("=I", stream.read(4))
        if size > 16_384:
            raise ValueError
        cookie = json.loads(stream.read(size))["cookie"]
        if (
            not isinstance(cookie, str)
            or not cookie.isascii()
            or not 0 < len(cookie) <= 8192
        ):
            raise ValueError
        message = sync(cookie)
    except (HTTPException, OSError, ValueError, KeyError, TypeError, struct.error):
        message = "Could not send the session to VS Code. Start sign-in again."

    reply = json.dumps({"message": message}).encode("utf-8")
    sys.stdout.buffer.write(struct.pack("=I", len(reply)) + reply)


if __name__ == "__main__":
    main()
