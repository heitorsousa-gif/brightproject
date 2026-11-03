package br.com.brightbee.meumod.client.carro;

import net.minecraft.client.renderer.entity.state.EntityRenderState;

public class SanderoRenderState extends EntityRenderState {
	public float yRot;
	public float hurtTime;
	public int hurtDir;
	public float damageTime;
	public float giroRodas;
	public float esterco;
	/** A câmera está dentro do carro em primeira pessoa: esconde os vidros para não tapar a visão. */
	public boolean motoristaDentro;
}
