package com.masamodu.probe;

interface IShell {
    void destroy() = 16777114;
    String exec(String command) = 1;
}
