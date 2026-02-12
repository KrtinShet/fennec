#!/usr/bin/env node
import { Command } from "commander";

const program = new Command();

program
  .name("fennec")
  .description("Fennec CLI")
  .version("0.1.0");

program.parse();
