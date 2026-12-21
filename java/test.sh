#!/usr/bin/env sh
# Compiles and runs the Java tests. Requires JDK 17+; no other dependencies.
set -e
cd "$(dirname "$0")"
rm -rf build
javac -encoding UTF-8 -d build $(find src -name "*.java")
java -cp build com.opstoolkit.decision.DecisionEngineTest
