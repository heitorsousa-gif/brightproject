package br.com.brightbee.meumod.client.carro;

import br.com.brightbee.meumod.MeuMod;
import br.com.brightbee.meumod.entity.SanderoEntity;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;

import net.minecraft.client.Minecraft;
import net.minecraft.client.model.geom.ModelLayerLocation;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.state.level.CameraRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.Identifier;
import net.minecraft.util.Mth;

public class SanderoRenderer extends EntityRenderer<SanderoEntity, SanderoRenderState> {
	public static final ModelLayerLocation CAMADA = new ModelLayerLocation(MeuMod.id("sandero"), "main");
	private static final Identifier TEXTURA = MeuMod.id("textures/entity/sandero.png");
	private final SanderoModel modelo;

	public SanderoRenderer(EntityRendererProvider.Context context) {
		super(context);
		this.modelo = new SanderoModel(context.bakeLayer(CAMADA));
		this.shadowRadius = 1.5F;
	}

	@Override
	public SanderoRenderState createRenderState() {
		return new SanderoRenderState();
	}

	@Override
	public void extractRenderState(SanderoEntity carro, SanderoRenderState state, float partialTicks) {
		super.extractRenderState(carro, state, partialTicks);
		state.yRot = carro.getYRot(partialTicks);
		state.hurtTime = carro.getHurtTime() - partialTicks;
		state.hurtDir = carro.getHurtDir();
		state.damageTime = Math.max(carro.getDamage() - partialTicks, 0.0F);
		state.giroRodas = carro.getGiroRodas(partialTicks);
		state.esterco = carro.getEsterco(partialTicks);
		Minecraft mc = Minecraft.getInstance();
		state.motoristaDentro = mc.options.getCameraType().isFirstPerson() && mc.getCameraEntity() != null
				&& carro.hasPassenger(mc.getCameraEntity());
	}

	@Override
	public void submit(SanderoRenderState state, PoseStack poseStack, SubmitNodeCollector collector, CameraRenderState camera) {
		poseStack.pushPose();
		poseStack.rotateDegrees(Axis.YP, 180.0F - state.yRot);
		if (state.hurtTime > 0.0F) {   // balança quando leva um soco, como o barco
			poseStack.rotateDegrees(Axis.ZP, Mth.sin(state.hurtTime) * state.hurtTime * state.damageTime / 40.0F * state.hurtDir);
		}
		// modelo em 1/32 de bloco com o chão em y = 48
		poseStack.scale(-1.0F, -1.0F, 1.0F);
		poseStack.translate(0.0F, -1.5F, 0.0F);
		poseStack.scale(0.5F, 0.5F, 0.5F);
		collector.submitModel(this.modelo, state, poseStack, TEXTURA, state.lightCoords, OverlayTexture.NO_OVERLAY, state.outlineColor);
		poseStack.popPose();
		super.submit(state, poseStack, collector, camera);
	}
}
