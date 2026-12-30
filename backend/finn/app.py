from fastapi import FastAPI


def create_app(data_dir, ollama_transport=None):
    return FastAPI()
